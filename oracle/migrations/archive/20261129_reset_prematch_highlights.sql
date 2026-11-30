-- Reset 10 season=2026 matches that had pre-match training/preview/conference videos linked before temporal & pre-match guardrails.
UPDATE public.matches
SET
    highlight_video_id = NULL,
    highlight_videos = NULL,
    last_youtube_check = NULL,
    youtube_region_info = NULL,
    updated_at = NOW()
WHERE season = 2026
  AND id IN (
      401882789, 401882793, 401880130, 401915502, 401915512,
      401915517, 401915292, 401915291, 401915295, 401882799
  );
