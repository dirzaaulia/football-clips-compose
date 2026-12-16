-- +goose Up
-- Production never received public.quota_usage_daily (defined in 00003), so the YouTube quota counter lived only in
-- daemon memory and reset on every restart. Recreate it with the same access rules.
CREATE TABLE IF NOT EXISTS public.quota_usage_daily (
    quota_date DATE PRIMARY KEY,
    units_used INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.quota_usage_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON public.quota_usage_daily FROM PUBLIC, web_anon;
GRANT ALL PRIVILEGES ON public.quota_usage_daily TO fc_operations;
DROP POLICY IF EXISTS "ops_all_quota" ON public.quota_usage_daily;
CREATE POLICY "ops_all_quota" ON public.quota_usage_daily FOR ALL TO fc_operations USING (true) WITH CHECK (true);

-- +goose Down
SELECT 1;
