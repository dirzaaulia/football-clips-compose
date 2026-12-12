-- Reset future-dated matches erroneously marked FINISHED by upstream schedule glitches (e.g., SPL 2026-12-18).
UPDATE public.matches
SET status = 'SCHEDULED',
    youtube_region_info = NULL,
    last_youtube_check = NULL,
    updated_at = NOW()
WHERE status = 'FINISHED'
  AND utc_date > NOW() + INTERVAL '2 hours'
  AND highlight_video_id IS NULL;
