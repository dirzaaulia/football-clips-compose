-- +goose Up
-- Enterprise Indexes, Archive UPDATE/DELETE Immutability, Least-Privilege NocoDB Role,
-- Persistent Quota Counter, and Interactive Fan Poll / MOTM Tables.

-- 1. Least-privilege NocoDB role (never use postgres superuser or expose profiles PII)
-- +goose StatementBegin
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nocodb_app') THEN
        CREATE ROLE nocodb_app NOLOGIN;
    END IF;
END $$;
-- +goose StatementEnd

GRANT USAGE ON SCHEMA public TO nocodb_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.competitions,
    public.supported_clubs,
    public.matches,
    public.standings,
    public.football_shorts,
    public.editorial_articles,
    public.broadcasters,
    public.affiliate_merchandise,
    public.highlight_taxonomy,
    public.highlight_reports
TO nocodb_app;
GRANT USAGE, SELECT ON SEQUENCE public.highlight_reports_id_seq TO nocodb_app;

DROP POLICY IF EXISTS "nocodb_ops_competitions" ON public.competitions;
DROP POLICY IF EXISTS "nocodb_ops_clubs" ON public.supported_clubs;
DROP POLICY IF EXISTS "nocodb_ops_matches" ON public.matches;
DROP POLICY IF EXISTS "nocodb_ops_standings" ON public.standings;
DROP POLICY IF EXISTS "nocodb_ops_shorts" ON public.football_shorts;
DROP POLICY IF EXISTS "nocodb_ops_articles" ON public.editorial_articles;
DROP POLICY IF EXISTS "nocodb_ops_broadcasters" ON public.broadcasters;
DROP POLICY IF EXISTS "nocodb_ops_merch" ON public.affiliate_merchandise;
DROP POLICY IF EXISTS "nocodb_ops_taxonomy" ON public.highlight_taxonomy;
DROP POLICY IF EXISTS "nocodb_ops_reports" ON public.highlight_reports;
CREATE POLICY "nocodb_ops_competitions" ON public.competitions FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_clubs" ON public.supported_clubs FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_matches" ON public.matches FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_standings" ON public.standings FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_shorts" ON public.football_shorts FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_articles" ON public.editorial_articles FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_broadcasters" ON public.broadcasters FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_merch" ON public.affiliate_merchandise FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_taxonomy" ON public.highlight_taxonomy FOR ALL TO nocodb_app USING (true) WITH CHECK (true);
CREATE POLICY "nocodb_ops_reports" ON public.highlight_reports FOR ALL TO nocodb_app USING (true) WITH CHECK (true);

-- 2. Extend archive immutability trigger to block both UPDATE and DELETE on season < 2026
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.protect_archive_matches_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.season IS NOT NULL AND OLD.season < 2026 THEN
        RETURN NULL;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS protect_archive_matches ON public.matches;
CREATE TRIGGER protect_archive_matches
    BEFORE UPDATE OR DELETE ON public.matches
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_archive_matches_fn();

-- 3. Critical production indexes eliminating sequential scans
CREATE INDEX IF NOT EXISTS idx_matches_catalog_highlights
    ON public.matches (season, competition_id, utc_date DESC, id DESC)
    WHERE highlight_video_id IS NOT NULL AND highlight_video_id <> '';

CREATE INDEX IF NOT EXISTS idx_matches_pending_highlights
    ON public.matches (status, utc_date DESC)
    WHERE status = 'FINISHED' AND season >= 2026;

CREATE INDEX IF NOT EXISTS idx_matches_home_team_date
    ON public.matches (home_team_id, utc_date DESC);

CREATE INDEX IF NOT EXISTS idx_matches_away_team_date
    ON public.matches (away_team_id, utc_date DESC);

CREATE INDEX IF NOT EXISTS idx_supported_clubs_aliases_gin
    ON public.supported_clubs USING gin (aliases);

CREATE INDEX IF NOT EXISTS idx_supported_clubs_shorts_check
    ON public.supported_clubs (is_active, last_shorts_check ASC NULLS FIRST);

CREATE INDEX IF NOT EXISTS idx_supported_clubs_name_lower
    ON public.supported_clubs (LOWER(name));

CREATE INDEX IF NOT EXISTS idx_broadcasters_competitions_gin
    ON public.broadcasters USING gin (competitions);

CREATE INDEX IF NOT EXISTS idx_fcm_dispatch_log_lookup
    ON public.fcm_dispatch_log (match_id, event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_fcm_dispatch_log_prune
    ON public.fcm_dispatch_log (created_at);

CREATE INDEX IF NOT EXISTS idx_highlight_reports_pending
    ON public.highlight_reports (status, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_highlight_reports_match_video
    ON public.highlight_reports (match_id, reported_video_id);

CREATE INDEX IF NOT EXISTS idx_user_analytics_events_created
    ON public.user_analytics_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_app_crashes_created
    ON public.app_crashes (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_standings_comp_season_pos
    ON public.standings (competition_code, season, position ASC);

CREATE INDEX IF NOT EXISTS idx_football_shorts_featured
    ON public.football_shorts (is_featured, hype_score DESC, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_football_shorts_created
    ON public.football_shorts (created_at DESC);

-- 4. Persistent YouTube quota table + Interactive Fan Poll & MOTM Voting tables
CREATE TABLE IF NOT EXISTS public.quota_usage_daily (
    quota_date DATE PRIMARY KEY,
    units_used INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.match_fan_polls (
    match_id BIGINT PRIMARY KEY,
    home_votes INT NOT NULL DEFAULT 0,
    draw_votes INT NOT NULL DEFAULT 0,
    away_votes INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.match_fan_poll_voters (
    match_id BIGINT NOT NULL,
    voter_hash TEXT NOT NULL,
    vote TEXT NOT NULL CHECK (vote IN ('home', 'draw', 'away')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (match_id, voter_hash)
);

CREATE TABLE IF NOT EXISTS public.match_motm_votes (
    match_id BIGINT NOT NULL,
    player_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    votes INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (match_id, player_id)
);

CREATE TABLE IF NOT EXISTS public.match_motm_voters (
    match_id BIGINT NOT NULL,
    voter_hash TEXT NOT NULL,
    player_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (match_id, voter_hash)
);

ALTER TABLE public.quota_usage_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_fan_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_fan_poll_voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_motm_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_motm_voters ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON public.quota_usage_daily FROM PUBLIC, web_anon;
REVOKE ALL PRIVILEGES ON public.match_fan_poll_voters FROM PUBLIC, web_anon;
REVOKE ALL PRIVILEGES ON public.match_motm_voters FROM PUBLIC, web_anon;
GRANT SELECT ON public.match_fan_polls, public.match_motm_votes TO web_anon;
GRANT ALL PRIVILEGES ON
    public.quota_usage_daily,
    public.match_fan_polls,
    public.match_fan_poll_voters,
    public.match_motm_votes,
    public.match_motm_voters
TO fc_operations;

DROP POLICY IF EXISTS "web_anon_read_polls" ON public.match_fan_polls;
DROP POLICY IF EXISTS "web_anon_read_motm" ON public.match_motm_votes;
CREATE POLICY "web_anon_read_polls" ON public.match_fan_polls FOR SELECT TO web_anon USING (true);
CREATE POLICY "web_anon_read_motm" ON public.match_motm_votes FOR SELECT TO web_anon USING (true);

DROP POLICY IF EXISTS "ops_all_quota" ON public.quota_usage_daily;
DROP POLICY IF EXISTS "ops_all_polls" ON public.match_fan_polls;
DROP POLICY IF EXISTS "ops_all_poll_voters" ON public.match_fan_poll_voters;
DROP POLICY IF EXISTS "ops_all_motm" ON public.match_motm_votes;
DROP POLICY IF EXISTS "ops_all_motm_voters" ON public.match_motm_voters;
CREATE POLICY "ops_all_quota" ON public.quota_usage_daily FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_polls" ON public.match_fan_polls FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_poll_voters" ON public.match_fan_poll_voters FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_motm" ON public.match_motm_votes FOR ALL TO fc_operations USING (true) WITH CHECK (true);
CREATE POLICY "ops_all_motm_voters" ON public.match_motm_voters FOR ALL TO fc_operations USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';

-- +goose Down
DROP TABLE IF EXISTS public.match_motm_voters;
DROP TABLE IF EXISTS public.match_motm_votes;
DROP TABLE IF EXISTS public.match_fan_poll_voters;
DROP TABLE IF EXISTS public.match_fan_polls;
DROP TABLE IF EXISTS public.quota_usage_daily;
DROP TRIGGER IF EXISTS protect_archive_matches ON public.matches;
CREATE TRIGGER protect_archive_matches
    BEFORE DELETE ON public.matches
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_archive_matches_fn();
