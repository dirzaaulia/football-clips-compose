-- +goose Up
-- Unlock existing 2026+ linked highlights whose embeddable=false, watchability_pct < 99.9,
-- or Tier >= 2 broadcaster lock was falsely marked OPTIMAL_LINKED or 100% WW.
-- Archive records (season < 2026) remain untouched per immutability invariant.

UPDATE public.matches
SET youtube_region_info = jsonb_set(
        jsonb_set(
            jsonb_set(
                jsonb_set(
                    COALESCE(youtube_region_info, '{}'::jsonb),
                    '{terminal}', 'false'::jsonb, true
                ),
                '{target_market_exhausted}', 'false'::jsonb, true
            ),
            '{sweep_count}', '0'::jsonb, true
        ),
        '{status}',
        CASE
            WHEN COALESCE(youtube_region_info->>'status', '') = 'OPTIMAL_LINKED' THEN '"LINKED"'::jsonb
            ELSE COALESCE(youtube_region_info->'status', '"LINKED"'::jsonb)
        END,
        true
    ),
    last_youtube_check = NULL,
    updated_at = NOW()
WHERE season >= 2026
  AND status = 'FINISHED'
  AND highlight_video_id IS NOT NULL
  AND (
      COALESCE((youtube_region_info->>'embeddable')::boolean, true) = false
      OR COALESCE((youtube_region_info->>'watchability_pct')::double precision, 100.0) < 99.9
      OR (
          COALESCE((youtube_region_info->>'tier')::int, 0) >= 2
          AND COALESCE((youtube_region_info->>'watchability_pct')::double precision, 0.0) >= 99.9
      )
  );
