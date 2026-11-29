-- Migration: Fix BL1/BEL1 YouTube channels, grant highlight_taxonomy read to fc_operations,
-- and reset 5 affected Nov 2026 matches (3 unlinked + 2 mislinked BEL1).
-- Safe & idempotent; strictly scoped to season >= 2026.

BEGIN;

-- 1. Fix Royal Charleroi SC (team_id=3616) wrongly pointing to @lommelsktv -> Sporting Charleroi TV
UPDATE supported_clubs
SET youtube_channel_id = 'UCuB2BBoeKhLNLFpfXGsX4Iw',
    youtube_handle = '@SportingCharleroiTV',
    updated_at = NOW()
WHERE team_id = 3616;

-- 2. Update FC Cologne (team_id=122) & 1. FC Köln (team_id=1) to official @fckoeln channel
UPDATE supported_clubs
SET youtube_channel_id = 'UCQZhvmm636X6I5rrnLFBp1w',
    youtube_handle = '@fckoeln',
    updated_at = NOW()
WHERE team_id IN (122, 1);

-- 3. Register official DAZN Belgium broadcaster for Belgian Pro League (BEL1)
INSERT INTO broadcasters (
    broadcaster_id,
    name,
    channel_handle,
    channel_id,
    competitions,
    allowed_countries,
    contract_start_year,
    contract_end_year,
    status,
    updated_at
) VALUES (
    'dazn_belgium',
    'DAZN Belgium',
    '@DAZN_BELGIUM',
    'UCoNxjVCzvR8teTG78wfyADw',
    '["BEL1"]'::jsonb,
    '["BE", "LU"]'::jsonb,
    2023,
    2029,
    'ACTIVE',
    NOW()
)
ON CONFLICT (broadcaster_id) DO UPDATE SET
    channel_handle = EXCLUDED.channel_handle,
    channel_id = EXCLUDED.channel_id,
    competitions = EXCLUDED.competitions,
    status = 'ACTIVE',
    updated_at = NOW();

-- 4. Allow fc_operations role to read highlight_taxonomy so fc-daemon hot-reload succeeds
GRANT SELECT ON highlight_taxonomy TO fc_operations;

-- 5. Reset cooldown on 3 unlinked Nov 28, 2026 BL1/BEL1 matches
UPDATE matches
SET last_youtube_check = NULL,
    youtube_region_info = NULL,
    updated_at = NOW()
WHERE id IN (401884721, 401878931, 401878933)
  AND season >= 2026;

-- 6. Clear 2 mislinked BEL1 matches (401878932 Cercle Brugge -> Club Brugge; 401878930 old 21-22 video)
UPDATE matches
SET highlight_video_id = NULL,
    backup_highlight_video_id = NULL,
    highlight_videos = '[]'::jsonb,
    last_youtube_check = NULL,
    youtube_region_info = NULL,
    backup_youtube_region_info = NULL,
    updated_at = NOW()
WHERE id IN (401878932, 401878930)
  AND season >= 2026;

COMMIT;
