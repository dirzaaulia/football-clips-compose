-- +goose Up
-- Enterprise Security Lockdown:
-- 1. Least-privilege PostgREST role (`authenticator` -> `web_anon`)
-- 2. Strict read-only public catalog (`web_anon`) + revoked anonymous PII/write/RPC access
-- 3. Single-query grouped catalog RPC to eliminate homepage 38-query fanout

-- +goose StatementBegin
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'web_anon') THEN
        CREATE ROLE web_anon NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN
        CREATE ROLE authenticator NOINHERIT LOGIN;
    END IF;
    GRANT web_anon TO authenticator;
END $$;
-- +goose StatementEnd

-- 1. Lock down SECURITY DEFINER functions (never callable by PUBLIC or web_anon)
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.prune_stale_shorts(
    p_max_age_days INT DEFAULT 30,
    p_max_capacity INT DEFAULT 3000
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_deleted_ttl INT := 0;
    v_deleted_cap INT := 0;
    v_total INT;
    v_excess INT;
BEGIN
    DELETE FROM public.football_shorts
    WHERE published_at < (NOW() - (p_max_age_days || ' days')::INTERVAL);
    GET DIAGNOSTICS v_deleted_ttl = ROW_COUNT;

    SELECT COUNT(*) INTO v_total FROM public.football_shorts;
    IF v_total > p_max_capacity THEN
        v_excess := v_total - p_max_capacity;
        DELETE FROM public.football_shorts
        WHERE id IN (
            SELECT id FROM public.football_shorts
            ORDER BY is_featured ASC, hype_score ASC, published_at ASC
            LIMIT v_excess
        );
        GET DIAGNOSTICS v_deleted_cap = ROW_COUNT;
    END IF;

    RETURN v_deleted_ttl + v_deleted_cap;
END;
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION public.prune_stale_shorts(INT, INT) FROM PUBLIC, web_anon;
GRANT EXECUTE ON FUNCTION public.prune_stale_shorts(INT, INT) TO fc_operations;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.set_user_premium_status(
    p_user_id TEXT,
    p_is_premium BOOLEAN,
    p_secret TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_expected_secret TEXT;
    v_updated_rows INT;
BEGIN
    v_expected_secret := current_setting('app.settings.revenuecat_webhook_secret', true);
    IF v_expected_secret IS NULL OR LENGTH(TRIM(v_expected_secret)) < 16 THEN
        RAISE EXCEPTION 'Unauthorized: webhook secret is not configured';
    END IF;
    IF p_secret IS NULL OR sha256(convert_to(p_secret, 'UTF8')) <> sha256(convert_to(v_expected_secret, 'UTF8')) THEN
        RAISE EXCEPTION 'Unauthorized: invalid webhook secret';
    END IF;

    UPDATE public.profiles
    SET is_premium = p_is_premium, updated_at = NOW()
    WHERE id = p_user_id;
    GET DIAGNOSTICS v_updated_rows = ROW_COUNT;

    IF v_updated_rows = 0 THEN
        INSERT INTO public.profiles (id, is_premium, created_at, updated_at)
        VALUES (p_user_id, p_is_premium, NOW(), NOW())
        ON CONFLICT (id) DO UPDATE SET is_premium = EXCLUDED.is_premium, updated_at = NOW();
    END IF;

    RETURN jsonb_build_object('success', true, 'user_id', p_user_id, 'is_premium', p_is_premium);
END;
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION public.set_user_premium_status(TEXT, BOOLEAN, TEXT) FROM PUBLIC, web_anon;
GRANT EXECUTE ON FUNCTION public.set_user_premium_status(TEXT, BOOLEAN, TEXT) TO fc_operations;

-- 2. Revoke all write/PII privileges from web_anon and enforce RLS
GRANT USAGE ON SCHEMA public TO web_anon;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM web_anon;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM web_anon;

-- Enable RLS across sensitive/operational tables (default-deny for web_anon)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_club_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processed_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.highlight_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_crashes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.highlight_taxonomy ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fcm_dispatch_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fcm_delivery_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telemetry_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worker_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supported_clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.standings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.football_shorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editorial_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_merchandise ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcasters ENABLE ROW LEVEL SECURITY;

-- Drop overly permissive legacy policies
DROP POLICY IF EXISTS "public_insert_analytics" ON public.user_analytics_events;
DROP POLICY IF EXISTS "public_read_analytics" ON public.user_analytics_events;
DROP POLICY IF EXISTS "public_read_cycles" ON public.worker_cycles;
DROP POLICY IF EXISTS "public_read_events" ON public.worker_events;
DROP POLICY IF EXISTS "public_read_matches" ON public.matches;
DROP POLICY IF EXISTS "public_read_competitions" ON public.competitions;
DROP POLICY IF EXISTS "public_read_supported_clubs" ON public.supported_clubs;
DROP POLICY IF EXISTS "public_read_standings" ON public.standings;
DROP POLICY IF EXISTS "Allow public read access to football_shorts" ON public.football_shorts;
DROP POLICY IF EXISTS "Public read published editorial articles" ON public.editorial_articles;

-- Strictly READ-ONLY policies for public catalog tables (web_anon)
DROP POLICY IF EXISTS "web_anon_read_matches" ON public.matches;
DROP POLICY IF EXISTS "web_anon_read_competitions" ON public.competitions;
DROP POLICY IF EXISTS "web_anon_read_clubs" ON public.supported_clubs;
DROP POLICY IF EXISTS "web_anon_read_standings" ON public.standings;
DROP POLICY IF EXISTS "web_anon_read_shorts" ON public.football_shorts;
DROP POLICY IF EXISTS "web_anon_read_articles" ON public.editorial_articles;
DROP POLICY IF EXISTS "web_anon_read_merch" ON public.affiliate_merchandise;
DROP POLICY IF EXISTS "web_anon_read_broadcasters" ON public.broadcasters;
CREATE POLICY "web_anon_read_matches" ON public.matches FOR SELECT TO web_anon USING (true);
CREATE POLICY "web_anon_read_competitions" ON public.competitions FOR SELECT TO web_anon USING (true);
CREATE POLICY "web_anon_read_clubs" ON public.supported_clubs FOR SELECT TO web_anon USING (true);
CREATE POLICY "web_anon_read_standings" ON public.standings FOR SELECT TO web_anon USING (true);
CREATE POLICY "web_anon_read_shorts" ON public.football_shorts FOR SELECT TO web_anon USING (true);
CREATE POLICY "web_anon_read_articles" ON public.editorial_articles FOR SELECT TO web_anon USING (status = 'published');
CREATE POLICY "web_anon_read_merch" ON public.affiliate_merchandise FOR SELECT TO web_anon USING (is_active = true);
CREATE POLICY "web_anon_read_broadcasters" ON public.broadcasters FOR SELECT TO web_anon USING (status = 'active');

GRANT SELECT ON
    public.matches,
    public.competitions,
    public.supported_clubs,
    public.standings,
    public.football_shorts,
    public.editorial_articles,
    public.affiliate_merchandise,
    public.broadcasters
TO web_anon;

GRANT USAGE ON SCHEMA public TO fc_operations;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO fc_operations;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO fc_operations;

-- Allow fc_operations (Go daemon & API Gateway) full row access under RLS
DROP POLICY IF EXISTS "ops_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "ops_all_sessions" ON public.app_sessions;
DROP POLICY IF EXISTS "ops_all_follows" ON public.device_club_follows;
DROP POLICY IF EXISTS "ops_all_webhooks" ON public.processed_webhook_events;
DROP POLICY IF EXISTS "ops_all_reports" ON public.highlight_reports;
DROP POLICY IF EXISTS "ops_all_analytics" ON public.user_analytics_events;
DROP POLICY IF EXISTS "ops_all_crashes" ON public.app_crashes;
DROP POLICY IF EXISTS "ops_all_matches" ON public.matches;
DROP POLICY IF EXISTS "ops_all_taxonomy" ON public.highlight_taxonomy;
DROP POLICY IF EXISTS "ops_all_fcm_log" ON public.fcm_dispatch_log;
DROP POLICY IF EXISTS "ops_all_fcm_daily" ON public.fcm_delivery_daily;
DROP POLICY IF EXISTS "ops_all_telemetry_state" ON public.telemetry_state;
DROP POLICY IF EXISTS "ops_all_worker_cycles" ON public.worker_cycles;
DROP POLICY IF EXISTS "ops_all_worker_events" ON public.worker_events;
DROP POLICY IF EXISTS "ops_all_competitions" ON public.competitions;
DROP POLICY IF EXISTS "ops_all_clubs" ON public.supported_clubs;
DROP POLICY IF EXISTS "ops_all_standings" ON public.standings;
DROP POLICY IF EXISTS "ops_all_shorts" ON public.football_shorts;
DROP POLICY IF EXISTS "ops_all_articles" ON public.editorial_articles;
DROP POLICY IF EXISTS "ops_all_merch" ON public.affiliate_merchandise;
DROP POLICY IF EXISTS "ops_all_broadcasters" ON public.broadcasters;
CREATE POLICY "ops_all_profiles" ON public.profiles FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_sessions" ON public.app_sessions FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_follows" ON public.device_club_follows FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_webhooks" ON public.processed_webhook_events FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_reports" ON public.highlight_reports FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_analytics" ON public.user_analytics_events FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_crashes" ON public.app_crashes FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_matches" ON public.matches FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_taxonomy" ON public.highlight_taxonomy FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_fcm_log" ON public.fcm_dispatch_log FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_fcm_daily" ON public.fcm_delivery_daily FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_telemetry_state" ON public.telemetry_state FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_worker_cycles" ON public.worker_cycles FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_worker_events" ON public.worker_events FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_competitions" ON public.competitions FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_clubs" ON public.supported_clubs FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_standings" ON public.standings FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_shorts" ON public.football_shorts FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_articles" ON public.editorial_articles FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_merch" ON public.affiliate_merchandise FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_broadcasters" ON public.broadcasters FOR ALL TO fc_operations USING (true) WITH CHECK (true);

-- 3. Single-query grouped highlights RPC (replaces 38-request homepage fanout)
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.get_catalog_highlights_grouped(
    p_season INT DEFAULT 2026,
    p_per_comp INT DEFAULT 20
)
RETURNS SETOF public.matches
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
    WITH ranked AS (
        SELECT m.*,
               ROW_NUMBER() OVER (
                   PARTITION BY m.competition_id
                   ORDER BY m.utc_date DESC, m.id DESC
               ) AS rn
        FROM public.matches m
        WHERE m.season = p_season
          AND m.highlight_video_id IS NOT NULL
          AND m.highlight_video_id <> ''
    )
    SELECT id, competition_id, competition_name, utc_date, status, matchday, stage,
           home_team_id, home_team_name, home_team_crest, away_team_id, away_team_name,
           away_team_crest, home_score, away_score, home_penalties, away_penalties,
           season, display_clock, round_name, provider, highlight_video_id,
           backup_highlight_video_id, last_youtube_check, youtube_region_info,
           backup_youtube_region_info, highlight_videos, viewer_availability,
           playback_mode, availability_verified, updated_at
    FROM ranked
    WHERE rn <= GREATEST(1, LEAST(p_per_comp, 50))
    ORDER BY utc_date DESC, id DESC;
$$;
-- +goose StatementEnd

REVOKE ALL ON FUNCTION public.get_catalog_highlights_grouped(INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_catalog_highlights_grouped(INT, INT) TO web_anon;

NOTIFY pgrst, 'reload schema';

-- +goose Down
DROP FUNCTION IF EXISTS public.get_catalog_highlights_grouped(INT, INT);
DROP POLICY IF EXISTS "ops_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "ops_all_sessions" ON public.app_sessions;
DROP POLICY IF EXISTS "ops_all_follows" ON public.device_club_follows;
DROP POLICY IF EXISTS "ops_all_webhooks" ON public.processed_webhook_events;
DROP POLICY IF EXISTS "ops_all_reports" ON public.highlight_reports;
DROP POLICY IF EXISTS "ops_all_analytics" ON public.user_analytics_events;
DROP POLICY IF EXISTS "ops_all_crashes" ON public.app_crashes;
DROP POLICY IF EXISTS "ops_all_matches" ON public.matches;
DROP POLICY IF EXISTS "ops_all_taxonomy" ON public.highlight_taxonomy;
DROP POLICY IF EXISTS "ops_all_fcm_log" ON public.fcm_dispatch_log;
DROP POLICY IF EXISTS "ops_all_fcm_daily" ON public.fcm_delivery_daily;
DROP POLICY IF EXISTS "ops_all_telemetry_state" ON public.telemetry_state;
DROP POLICY IF EXISTS "ops_all_worker_cycles" ON public.worker_cycles;
DROP POLICY IF EXISTS "ops_all_worker_events" ON public.worker_events;
DROP POLICY IF EXISTS "ops_all_competitions" ON public.competitions;
DROP POLICY IF EXISTS "ops_all_clubs" ON public.supported_clubs;
DROP POLICY IF EXISTS "ops_all_standings" ON public.standings;
DROP POLICY IF EXISTS "ops_all_shorts" ON public.football_shorts;
DROP POLICY IF EXISTS "ops_all_articles" ON public.editorial_articles;
DROP POLICY IF EXISTS "ops_all_merch" ON public.affiliate_merchandise;
DROP POLICY IF EXISTS "ops_all_broadcasters" ON public.broadcasters;
DROP POLICY IF EXISTS "web_anon_read_matches" ON public.matches;
DROP POLICY IF EXISTS "web_anon_read_competitions" ON public.competitions;
DROP POLICY IF EXISTS "web_anon_read_clubs" ON public.supported_clubs;
DROP POLICY IF EXISTS "web_anon_read_standings" ON public.standings;
DROP POLICY IF EXISTS "web_anon_read_shorts" ON public.football_shorts;
DROP POLICY IF EXISTS "web_anon_read_articles" ON public.editorial_articles;
DROP POLICY IF EXISTS "web_anon_read_merch" ON public.affiliate_merchandise;
DROP POLICY IF EXISTS "web_anon_read_broadcasters" ON public.broadcasters;
