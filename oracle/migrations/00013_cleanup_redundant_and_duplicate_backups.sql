-- +goose Up
-- Clean up duplicate (backup == primary) and redundant (primary already 100% WW & embeddable)
-- backup highlight links across all FINISHED matches (including Archive < 2026 via safe UPDATE).

UPDATE public.matches
SET backup_highlight_video_id = NULL,
    backup_youtube_region_info = NULL,
    updated_at = NOW()
WHERE status = 'FINISHED'
  AND backup_highlight_video_id IS NOT NULL
  AND (
      backup_highlight_video_id = highlight_video_id
      OR (
          COALESCE((youtube_region_info->>'watchability_pct')::double precision, 0.0) >= 99.9
          AND COALESCE((youtube_region_info->>'embeddable')::boolean, false) = true
      )
  );
