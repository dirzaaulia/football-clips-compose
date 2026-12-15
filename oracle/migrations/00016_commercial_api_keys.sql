-- +goose Up
-- 00016_commercial_api_keys.sql
-- Commercial Football Data API Gateway: API Keys, Tiered Quotas, Usage Metering & Abuse Detection

CREATE TABLE IF NOT EXISTS public.api_keys (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key_hash        text NOT NULL UNIQUE,
    key_prefix      text NOT NULL,
    owner_name      text NOT NULL,
    owner_email     text NOT NULL DEFAULT '',
    plan_tier       text NOT NULL DEFAULT 'FREE' CHECK (plan_tier IN ('FREE', 'PRO', 'ENTERPRISE')),
    rpm_limit       integer NOT NULL DEFAULT 10,
    daily_quota     integer NOT NULL DEFAULT 100,
    status          text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'REVOKED')),
    suspend_reason  text NOT NULL DEFAULT '',
    allowed_ips     jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at      timestamptz NOT NULL DEFAULT now(),
    last_used_at    timestamptz,
    expires_at      timestamptz
);

CREATE INDEX IF NOT EXISTS idx_api_keys_hash ON public.api_keys (key_hash);
CREATE INDEX IF NOT EXISTS idx_api_keys_status ON public.api_keys (status);

CREATE TABLE IF NOT EXISTS public.api_usage_daily (
    key_id             uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
    usage_date         date NOT NULL,
    request_count      integer NOT NULL DEFAULT 0,
    error_4xx_count    integer NOT NULL DEFAULT 0,
    rate_limited_count integer NOT NULL DEFAULT 0,
    PRIMARY KEY (key_id, usage_date)
);

CREATE TABLE IF NOT EXISTS public.api_usage_logs (
    id          bigserial PRIMARY KEY,
    key_id      uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
    client_ip   text NOT NULL DEFAULT '',
    ip_prefix   text NOT NULL DEFAULT '',
    user_agent  text NOT NULL DEFAULT '',
    method      text NOT NULL,
    path        text NOT NULL,
    status_code integer NOT NULL,
    latency_ms  integer NOT NULL DEFAULT 0,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_usage_logs_key_time ON public.api_usage_logs (key_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_api_usage_logs_created ON public.api_usage_logs (created_at);

CREATE TABLE IF NOT EXISTS public.api_abuse_events (
    id           bigserial PRIMARY KEY,
    key_id       uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
    rule_code    text NOT NULL,
    severity     text NOT NULL DEFAULT 'WARN' CHECK (severity IN ('WARN', 'CRITICAL')),
    details      jsonb NOT NULL DEFAULT '{}'::jsonb,
    action_taken text NOT NULL DEFAULT 'LOGGED',
    created_at   timestamptz NOT NULL DEFAULT now(),
    resolved_at  timestamptz
);

CREATE INDEX IF NOT EXISTS idx_api_abuse_events_key ON public.api_abuse_events (key_id, created_at DESC);

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_abuse_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.api_keys, public.api_usage_daily, public.api_usage_logs, public.api_abuse_events FROM web_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.api_keys, public.api_usage_daily, public.api_usage_logs, public.api_abuse_events TO fc_operations;

-- +goose Down
DROP TABLE IF EXISTS public.api_abuse_events;
DROP TABLE IF EXISTS public.api_usage_logs;
DROP TABLE IF EXISTS public.api_usage_daily;
DROP TABLE IF EXISTS public.api_keys;
