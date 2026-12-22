-- +goose Up
-- Fix resolve_match_playback: handle blank primary, check embeddable backup/alternates even when primary
-- is external-only, and never leak a blocked video_id when region_blocked.
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.resolve_match_playback(
    p_match_id BIGINT,
    p_country TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_country TEXT := UPPER(TRIM(COALESCE(p_country, '')));
    v_total INT;
    v_pick RECORD;
BEGIN
    SELECT COUNT(*) INTO v_total FROM public.match_videos WHERE match_id = p_match_id;
    IF v_total = 0 THEN
        RETURN jsonb_build_object('video_id', '', 'playback_mode', 'unavailable', 'reason', 'NO_VIDEO');
    END IF;

    -- Pass 1: Embeddable + Country Allowed (Primary -> Backup -> Alternates by rank)
    SELECT mv.video_id INTO v_pick
    FROM public.match_videos mv
    WHERE mv.match_id = p_match_id
      AND mv.embeddable = TRUE
      AND public.is_region_allowed_for_country(
          jsonb_build_object('allowed', to_jsonb(mv.allowed_countries), 'blocked', to_jsonb(mv.blocked_countries)),
          v_country
      )
    ORDER BY mv.rank ASC
    LIMIT 1;
    IF FOUND THEN
        RETURN jsonb_build_object('video_id', v_pick.video_id, 'playback_mode', 'embed', 'reason', 'OK');
    END IF;

    -- Pass 2: Country Allowed (External YouTube required)
    SELECT mv.video_id INTO v_pick
    FROM public.match_videos mv
    WHERE mv.match_id = p_match_id
      AND public.is_region_allowed_for_country(
          jsonb_build_object('allowed', to_jsonb(mv.allowed_countries), 'blocked', to_jsonb(mv.blocked_countries)),
          v_country
      )
    ORDER BY mv.rank ASC
    LIMIT 1;
    IF FOUND THEN
        RETURN jsonb_build_object('video_id', v_pick.video_id, 'playback_mode', 'external', 'reason', 'EMBED_DISABLED');
    END IF;

    RETURN jsonb_build_object(
        'video_id', '',
        'playback_mode', 'region_blocked',
        'blocked_country', v_country,
        'reason', 'REGION_BLOCKED'
    );
END;
$$;
-- +goose StatementEnd
NOTIFY pgrst, 'reload schema';

-- +goose Down
SELECT 1;
