-- +goose Up
-- Enterprise Migration 00004: Official-only channel cleanup, broadcasters RLS/schema alignment,
-- dedicated NocoDB schema, TRUNCATE lock on matches, monotonic billing timestamp, and match FKs.

-- 1. Broadcasters schema & case-insensitive RLS alignment
ALTER TABLE public.broadcasters
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS contract_start_year INT,
    ADD COLUMN IF NOT EXISTS contract_end_year INT;

UPDATE public.broadcasters
SET competitions = '["CL", "EL", "ECL", "CNL", "WCQ_CONCACAF", "UNL"]'::jsonb,
    status = 'active',
    updated_at = NOW()
WHERE broadcaster_id = 'cbs_golazo_us';

UPDATE public.broadcasters
SET status = LOWER(status)
WHERE status IS NOT NULL AND status <> LOWER(status);

DROP POLICY IF EXISTS "web_anon_read_broadcasters" ON public.broadcasters;
CREATE POLICY "web_anon_read_broadcasters"
    ON public.broadcasters FOR SELECT TO web_anon
    USING (LOWER(status) = 'active');

-- 2. Worker event retention privilege + protect matches from TRUNCATE bypassing triggers
GRANT DELETE ON public.worker_events TO fc_operations;
REVOKE TRUNCATE ON public.matches FROM fc_operations;

-- 3. Dedicated NocoDB metadata schema + monotonic RevenueCat timestamp + multi-region affiliate metadata
CREATE SCHEMA IF NOT EXISTS nocodb AUTHORIZATION nocodb_app;
GRANT USAGE, CREATE ON SCHEMA nocodb TO nocodb_app;

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS premium_updated_event_ts_ms BIGINT NOT NULL DEFAULT 0;

ALTER TABLE public.affiliate_merchandise
    ADD COLUMN IF NOT EXISTS country_code TEXT NOT NULL DEFAULT 'GLOBAL',
    ADD COLUMN IF NOT EXISTS network TEXT NOT NULL DEFAULT 'amazon';

-- 4. Clear unofficial/pirate channel links on season >= 2026 matches & reset cooldowns
UPDATE public.matches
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

UPDATE public.matches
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

-- 5. Foreign-key integrity on polls, MOTM votes, and highlight reports
DELETE FROM public.match_fan_poll_voters p
WHERE NOT EXISTS (SELECT 1 FROM public.matches m WHERE m.id = p.match_id);
DELETE FROM public.match_fan_polls p
WHERE NOT EXISTS (SELECT 1 FROM public.matches m WHERE m.id = p.match_id);
DELETE FROM public.match_motm_voters v
WHERE NOT EXISTS (SELECT 1 FROM public.matches m WHERE m.id = v.match_id);
DELETE FROM public.match_motm_votes v
WHERE NOT EXISTS (SELECT 1 FROM public.matches m WHERE m.id = v.match_id);
DELETE FROM public.highlight_reports r
WHERE NOT EXISTS (SELECT 1 FROM public.matches m WHERE m.id = r.match_id);

-- +goose StatementBegin
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_match_fan_polls_match_id') THEN
        ALTER TABLE public.match_fan_polls
            ADD CONSTRAINT fk_match_fan_polls_match_id
            FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_match_fan_poll_voters_match_id') THEN
        ALTER TABLE public.match_fan_poll_voters
            ADD CONSTRAINT fk_match_fan_poll_voters_match_id
            FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_match_motm_votes_match_id') THEN
        ALTER TABLE public.match_motm_votes
            ADD CONSTRAINT fk_match_motm_votes_match_id
            FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_match_motm_voters_match_id') THEN
        ALTER TABLE public.match_motm_voters
            ADD CONSTRAINT fk_match_motm_voters_match_id
            FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_highlight_reports_match_id') THEN
        ALTER TABLE public.highlight_reports
            ADD CONSTRAINT fk_highlight_reports_match_id
            FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;
    END IF;
END $$;
-- +goose StatementEnd

NOTIFY pgrst, 'reload schema';

-- +goose Down
ALTER TABLE public.highlight_reports DROP CONSTRAINT IF EXISTS fk_highlight_reports_match_id;
ALTER TABLE public.match_motm_voters DROP CONSTRAINT IF EXISTS fk_match_motm_voters_match_id;
ALTER TABLE public.match_motm_votes DROP CONSTRAINT IF EXISTS fk_match_motm_votes_match_id;
ALTER TABLE public.match_fan_poll_voters DROP CONSTRAINT IF EXISTS fk_match_fan_poll_voters_match_id;
ALTER TABLE public.match_fan_polls DROP CONSTRAINT IF EXISTS fk_match_fan_polls_match_id;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS premium_updated_event_ts_ms;
GRANT TRUNCATE ON public.matches TO fc_operations;
DROP POLICY IF EXISTS "web_anon_read_broadcasters" ON public.broadcasters;
CREATE POLICY "web_anon_read_broadcasters"
    ON public.broadcasters FOR SELECT TO web_anon
    USING (status = 'active');
