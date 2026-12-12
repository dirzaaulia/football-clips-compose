-- +goose Up
-- Server-side PostgreSQL helper for country- & embeddable-aware playback resolution.
-- Preserves all existing match columns for full backward compatibility.

CREATE OR REPLACE FUNCTION public.is_region_allowed_for_country(
    p_reg JSONB,
    p_country TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_country TEXT := UPPER(TRIM(COALESCE(p_country, '')));
    v_allowed JSONB;
    v_blocked JSONB;
BEGIN
    IF p_reg IS NULL OR v_country = '' THEN
        RETURN TRUE;
    END IF;
    v_allowed := COALESCE(p_reg->'allowed', p_reg->'allowed_countries', '[]'::jsonb);
    IF jsonb_typeof(v_allowed) = 'array' AND jsonb_array_length(v_allowed) > 0 THEN
        RETURN EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(v_allowed) AS c
            WHERE UPPER(c) = v_country
        );
    END IF;
    v_blocked := COALESCE(p_reg->'blocked', p_reg->'blocked_countries', '[]'::jsonb);
    IF jsonb_typeof(v_blocked) = 'array' AND jsonb_array_length(v_blocked) > 0 THEN
        RETURN NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(v_blocked) AS c
            WHERE UPPER(c) = v_country
        );
    END IF;
    RETURN TRUE;
END;
$$;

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
                IF v_vid <> '' AND public.is_region_allowed_for_country(v_reg, v_country)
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

    RETURN jsonb_build_object(
        'video_id', v_row.highlight_video_id,
        'playback_mode', 'region_blocked',
        'blocked_country', v_country,
        'reason', 'REGION_BLOCKED'
    );
END;
$$;
