-- +goose Up
-- The anonymous PostgREST role (web_anon) held INSERT/UPDATE/DELETE on operational and whitelist tables, so anyone on the
-- public edge could alter matches, channel whitelists and telemetry. Anonymous clients only read these tables; every
-- write goes through the Go API / daemon (fc_operations). Tables written by client apps (analytics events, follows,
-- highlight reports, notifications) are intentionally left for a separate review.
REVOKE INSERT, UPDATE, DELETE ON
    public.matches, public.competitions, public.supported_clubs, public.broadcasters, public.standings,
    public.football_shorts, public.editorial_articles, public.app_config, public.highlight_taxonomy,
    public.worker_cycles, public.worker_events, public.telemetry_state, public.fcm_delivery_daily,
    public.fcm_dispatch_log, public.goose_db_version
FROM web_anon;
GRANT DELETE ON public.football_shorts TO fc_operations;

-- +goose Down
SELECT 1;
