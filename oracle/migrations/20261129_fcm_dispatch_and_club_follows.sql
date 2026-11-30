-- Live FCM dispatch log, per-device club follows, and daily FCM delivery aggregates.
CREATE TABLE IF NOT EXISTS public.fcm_dispatch_log (
    id BIGSERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    event_type TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    match_id BIGINT,
    club_id INT,
    http_status INT NOT NULL DEFAULT 0,
    ok BOOLEAN NOT NULL DEFAULT FALSE,
    error TEXT
);
CREATE INDEX IF NOT EXISTS idx_fcm_dispatch_log_created ON public.fcm_dispatch_log (created_at DESC);
GRANT SELECT ON public.fcm_dispatch_log TO web_anon;

CREATE TABLE IF NOT EXISTS public.device_club_follows (
    device_id TEXT NOT NULL,
    club_id INT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'android',
    app_version TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (device_id, club_id)
);
CREATE INDEX IF NOT EXISTS idx_device_club_follows_club ON public.device_club_follows (club_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_club_follows TO web_anon;

CREATE TABLE IF NOT EXISTS public.fcm_delivery_daily (
    day DATE NOT NULL,
    app_id TEXT NOT NULL,
    accepted BIGINT NOT NULL DEFAULT 0,
    delivered_pct NUMERIC,
    delayed_pct NUMERIC,
    dropped_pct NUMERIC,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (day, app_id)
);
GRANT SELECT ON public.fcm_delivery_daily TO web_anon;

NOTIFY pgrst, 'reload schema';
