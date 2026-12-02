-- Migration: Enforce Official-Only Licensed Channels on season >= 2026,
-- expand CBS Sports Golazo to UEFA competitions, grant worker_events DELETE to fc_operations,
-- and clear unofficial/pirate channel links & starved cooldowns for immediate official re-linking.

BEGIN;

-- 1. Fix [TELEMETRY_PRUNE_WARN] permission denied for table worker_events
GRANT DELETE ON worker_events TO fc_operations;

-- 2. Ensure CBS Sports Golazo covers UEFA club competitions (CL, EL, ECL)
UPDATE broadcasters
SET competitions = '["CL", "EL", "ECL", "CNL", "WCQ_CONCACAF", "UNL"]'::jsonb,
    status = 'ACTIVE',
    updated_at = NOW()
WHERE broadcaster_id = 'cbs_golazo_us';

-- 3. Clear unofficial/pirate channel links on active season >= 2026 matches so fc-daemon re-links strictly from official channels
UPDATE matches
SET highlight_video_id = NULL,
    backup_highlight_video_id = NULL,
    highlight_videos = '[]'::jsonb,
    youtube_region_info = NULL,
    backup_youtube_region_info = NULL,
    last_youtube_check = NULL,
    updated_at = NOW()
WHERE season >= 2026
  AND status = 'FINISHED'
  AND highlight_videos IS NOT NULL
  AND jsonb_typeof(highlight_videos) = 'array'
  AND jsonb_array_length(highlight_videos) > 0
  AND LOWER(COALESCE(highlight_videos->0->>'channel_handle', highlight_videos->0->>'channel', '')) IN (
      'sport hd', 'sponitor', 'imran news network', 'dollar vfx', 'chefon ff',
      'upires futebol', 'best most last', 'gameheat', 'prs soul', 'dmd sports tv',
      'wigans', 'fifa live', 'jtm10', 'myco sports', 'hegere academy', '90footyhd',
      'stoppage time', 'tactical logic ai', 'candil pro studio', 'torcida gamers',
      'allsvenskan highlights', 'lietuvos futbolo archyvas', 'football world results',
      'dardanian football', 'ag tv', 'delije sever tv', 'g3', 'ifrat toons',
      'cbv highlights', 'dmx football', 'qwertz-borusse', 'as media', 'capitão',
      'mrock254_sports media', 'sports jjo', 'pixel pitch eu', 'bonkers broadcasting network',
      'golden picks', 'ofc tv'
  );

-- 4. Reset cooldown on all currently unlinked finished 2026+ matches (last 35 days) so starvation-free fc-daemon sweeps them immediately
UPDATE matches
SET last_youtube_check = NULL,
    youtube_region_info = CASE
        WHEN COALESCE(youtube_region_info->>'status', '') = 'UNAVAILABLE' THEN NULL
        ELSE youtube_region_info
    END,
    updated_at = NOW()
WHERE season >= 2026
  AND status = 'FINISHED'
  AND utc_date >= NOW() - INTERVAL '35 days'
  AND utc_date <= NOW() - INTERVAL '2 hours'
  AND (highlight_video_id IS NULL OR highlight_video_id = '');

COMMIT;
