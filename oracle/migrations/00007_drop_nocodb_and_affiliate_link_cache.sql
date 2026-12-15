-- +goose Up
-- 1. Decommission NocoDB: drop policies, schema, and least-privilege nocodb_app role.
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
DROP SCHEMA IF EXISTS nocodb CASCADE;

-- +goose StatementBegin
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nocodb_app') THEN
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM nocodb_app;
        REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM nocodb_app;
        REVOKE USAGE ON SCHEMA public FROM nocodb_app;
        DROP ROLE nocodb_app;
    END IF;
END $$;
-- +goose StatementEnd

-- 2. Auto-Pilot Endless Affiliate Cache (7-day TTL, zero manual curation)
CREATE TABLE IF NOT EXISTS public.affiliate_link_cache (
    cache_key TEXT PRIMARY KEY,
    network TEXT NOT NULL,
    country_code TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    cta TEXT NOT NULL,
    destination_url TEXT NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    disclosure TEXT NOT NULL,
    is_sponsored BOOLEAN NOT NULL DEFAULT TRUE,
    expires_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_affiliate_link_cache_expires_at
    ON public.affiliate_link_cache (expires_at);

ALTER TABLE public.affiliate_link_cache ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.affiliate_link_cache FROM web_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.affiliate_link_cache TO fc_operations;
DROP POLICY IF EXISTS "ops_all_affiliate_link_cache" ON public.affiliate_link_cache;
CREATE POLICY "ops_all_affiliate_link_cache"
    ON public.affiliate_link_cache FOR ALL TO fc_operations
    USING (true) WITH CHECK (true);

-- +goose Down
DROP TABLE IF EXISTS public.affiliate_link_cache;
