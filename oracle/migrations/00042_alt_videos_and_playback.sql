-- +goose Up
-- Compact list of the alternate videos of a match, for the cards. Primary and backup keep their own columns.
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS alt_videos jsonb;

-- Alternates without region data are unknown, not unrestricted.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.sync_match_videos(p_match_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
    m record;
BEGIN
    SELECT id, season, highlight_video_id, backup_highlight_video_id, youtube_region_info, backup_youtube_region_info,
           highlight_videos INTO m FROM public.matches WHERE id = p_match_id;
    IF NOT FOUND OR m.season < public.active_season() THEN
        RETURN;
    END IF;
    CREATE TEMP TABLE IF NOT EXISTS _mv_want (LIKE public.match_videos INCLUDING DEFAULTS) ON COMMIT DROP;
    TRUNCATE _mv_want;
    INSERT INTO _mv_want (match_id, video_id, role, rank, embeddable, duration_seconds, allowed_countries,
                          blocked_countries, watchability_pct)
    SELECT m.id, m.highlight_video_id, 'PRIMARY', 0, COALESCE((m.youtube_region_info ->> 'embeddable')::boolean, true),
           (m.youtube_region_info ->> 'duration_seconds')::int, public.region_list(m.youtube_region_info, 'allowed'),
           public.region_list(m.youtube_region_info, 'blocked'), (m.youtube_region_info ->> 'watchability_pct')::real
    WHERE COALESCE(m.highlight_video_id, '') <> '';
    INSERT INTO _mv_want (match_id, video_id, role, rank, embeddable, duration_seconds, allowed_countries,
                          blocked_countries, watchability_pct)
    SELECT m.id, m.backup_highlight_video_id, 'BACKUP', 1,
           COALESCE((m.backup_youtube_region_info ->> 'embeddable')::boolean, true),
           (m.backup_youtube_region_info ->> 'duration_seconds')::int,
           public.region_list(m.backup_youtube_region_info, 'allowed'),
           public.region_list(m.backup_youtube_region_info, 'blocked'),
           (m.backup_youtube_region_info ->> 'watchability_pct')::real
    WHERE COALESCE(m.backup_highlight_video_id, '') <> '' AND m.backup_highlight_video_id IS DISTINCT FROM m.highlight_video_id;
    IF jsonb_typeof(m.highlight_videos) = 'array' THEN
        INSERT INTO _mv_want (match_id, video_id, role, rank, source, channel_title, embeddable, duration_seconds,
                              allowed_countries, blocked_countries, watchability_pct)
        SELECT m.id, e ->> 'video_id', 'ALTERNATE', 1 + o::int, e ->> 'source', e ->> 'channel',
               COALESCE((COALESCE(e -> 'youtube_region_info', e) ->> 'embeddable')::boolean, true),
               COALESCE((e -> 'youtube_region_info' ->> 'duration_seconds'), e ->> 'duration')::int,
               public.region_list(COALESCE(e -> 'youtube_region_info', e), 'allowed'),
               public.region_list(COALESCE(e -> 'youtube_region_info', e), 'blocked'),
               (COALESCE(e -> 'youtube_region_info', e) ->> 'watchability_pct')::real
        FROM jsonb_array_elements(m.highlight_videos) WITH ORDINALITY AS t (e, o)
        WHERE COALESCE(e ->> 'video_id', '') <> ''
          AND (e ? 'youtube_region_info' OR e ? 'allowed' OR e ? 'blocked') -- no region data means unknown reach, never a free pass
          AND e ->> 'video_id' NOT IN (SELECT video_id FROM _mv_want)
        ON CONFLICT DO NOTHING;
    END IF;
    DELETE FROM public.match_videos mv WHERE mv.match_id = m.id AND mv.video_id NOT IN (SELECT video_id FROM _mv_want);
    INSERT INTO public.match_videos AS mv (match_id, video_id, role, rank, source, channel_title, embeddable,
                                           duration_seconds, allowed_countries, blocked_countries, watchability_pct)
    SELECT DISTINCT ON (video_id) match_id, video_id, role, rank, source, channel_title, embeddable, duration_seconds,
           allowed_countries, blocked_countries, watchability_pct FROM _mv_want ORDER BY video_id, rank
    ON CONFLICT (match_id, video_id) DO UPDATE SET role = EXCLUDED.role, rank = EXCLUDED.rank,
        embeddable = EXCLUDED.embeddable, duration_seconds = EXCLUDED.duration_seconds,
        allowed_countries = EXCLUDED.allowed_countries, blocked_countries = EXCLUDED.blocked_countries,
        watchability_pct = EXCLUDED.watchability_pct, source = COALESCE(EXCLUDED.source, mv.source),
        channel_title = COALESCE(EXCLUDED.channel_title, mv.channel_title);
END;
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.refresh_alt_videos(p_match_id bigint) RETURNS void
LANGUAGE sql AS $$
    UPDATE public.matches m SET alt_videos = (
        SELECT jsonb_agg(jsonb_build_object(
            'video_id', v.video_id, 'embeddable', v.embeddable,
            'allowed', to_jsonb(v.allowed_countries), 'blocked', to_jsonb(v.blocked_countries)) ORDER BY v.rank)
        FROM public.match_videos v WHERE v.match_id = m.id AND v.role = 'ALTERNATE')
    WHERE m.id = p_match_id AND m.season >= public.active_season()
$$;
-- +goose StatementEnd

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.trg_sync_match_videos() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM public.sync_match_videos(NEW.id);
    PERFORM public.refresh_alt_videos(NEW.id);
    RETURN NULL;
END;
$$;
-- +goose StatementEnd

-- A viewer whose country only has an alternate that cannot be embedded still gets it on YouTube.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.resolve_match_playback(
    p_match_id BIGINT,
    p_country TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_row RECORD;
    v_country TEXT := UPPER(TRIM(COALESCE(p_country, '')));
    v_item JSONB;
    v_vid TEXT;
    v_reg JSONB;
BEGIN
    SELECT highlight_video_id, youtube_region_info,
           backup_highlight_video_id, backup_youtube_region_info,
           highlight_videos
    INTO v_row
    FROM public.matches
    WHERE id = p_match_id;

    IF NOT FOUND OR COALESCE(v_row.highlight_video_id, '') = '' THEN
        RETURN jsonb_build_object('video_id', '', 'playback_mode', 'unavailable', 'reason', 'NO_VIDEO');
    END IF;

    -- Pass 1: Embeddable + Country Allowed (Primary -> Backup -> highlight_videos[])
    IF COALESCE(v_row.youtube_region_info->>'playback_mode', '') <> 'external' THEN
        IF public.is_region_allowed_for_country(v_row.youtube_region_info, v_country)
           AND COALESCE((v_row.youtube_region_info->>'embeddable')::boolean, TRUE) THEN
            RETURN jsonb_build_object('video_id', v_row.highlight_video_id, 'playback_mode', 'embed', 'reason', 'OK');
        END IF;
        IF COALESCE(v_row.backup_highlight_video_id, '') <> ''
           AND public.is_region_allowed_for_country(v_row.backup_youtube_region_info, v_country)
           AND COALESCE((v_row.backup_youtube_region_info->>'embeddable')::boolean, TRUE) THEN
            RETURN jsonb_build_object('video_id', v_row.backup_highlight_video_id, 'playback_mode', 'embed', 'reason', 'OK');
        END IF;
        IF jsonb_typeof(v_row.highlight_videos) = 'array' THEN
            FOR v_item IN SELECT value FROM jsonb_array_elements(v_row.highlight_videos) LOOP
                v_vid := COALESCE(v_item->>'video_id', '');
                v_reg := COALESCE(v_item->'youtube_region_info', v_item);
                IF v_vid <> '' AND (v_item ? 'youtube_region_info' OR v_item ? 'allowed' OR v_item ? 'blocked')
                   AND public.is_region_allowed_for_country(v_reg, v_country)
                   AND COALESCE((v_reg->>'embeddable')::boolean, TRUE) THEN
                    RETURN jsonb_build_object('video_id', v_vid, 'playback_mode', 'embed', 'reason', 'OK');
                END IF;
            END LOOP;
        END IF;
    END IF;

    -- Pass 2: Country Allowed (External YouTube required)
    IF public.is_region_allowed_for_country(v_row.youtube_region_info, v_country) THEN
        RETURN jsonb_build_object('video_id', v_row.highlight_video_id, 'playback_mode', 'external', 'reason', 'EMBED_DISABLED');
    END IF;
    IF COALESCE(v_row.backup_highlight_video_id, '') <> ''
       AND public.is_region_allowed_for_country(v_row.backup_youtube_region_info, v_country) THEN
        RETURN jsonb_build_object('video_id', v_row.backup_highlight_video_id, 'playback_mode', 'external', 'reason', 'EMBED_DISABLED');
    END IF;

    IF jsonb_typeof(v_row.highlight_videos) = 'array' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(v_row.highlight_videos) LOOP
            v_vid := COALESCE(v_item->>'video_id', '');
            v_reg := COALESCE(v_item->'youtube_region_info', v_item);
            IF v_vid <> '' AND (v_item ? 'youtube_region_info' OR v_item ? 'allowed' OR v_item ? 'blocked')
                   AND public.is_region_allowed_for_country(v_reg, v_country) THEN
                RETURN jsonb_build_object('video_id', v_vid, 'playback_mode', 'external', 'reason', 'EMBED_DISABLED');
            END IF;
        END LOOP;
    END IF;

    RETURN jsonb_build_object(
        'video_id', v_row.highlight_video_id,
        'playback_mode', 'region_blocked',
        'blocked_country', v_country,
        'reason', 'REGION_BLOCKED'
    );
END;
$$;
-- +goose StatementEnd

SELECT public.sync_match_videos(id) FROM public.matches WHERE season >= public.active_season();
SELECT public.refresh_alt_videos(id) FROM public.matches WHERE season >= public.active_season();
NOTIFY pgrst, 'reload schema';

-- +goose Down
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.trg_sync_match_videos() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM public.sync_match_videos(NEW.id);
    RETURN NULL;
END;
$$;
-- +goose StatementEnd
ALTER TABLE public.matches DROP COLUMN IF EXISTS alt_videos;
DROP FUNCTION IF EXISTS public.refresh_alt_videos(bigint);
