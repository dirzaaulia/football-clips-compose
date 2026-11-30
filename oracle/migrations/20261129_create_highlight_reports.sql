-- Migration: Create highlight_reports table for Match Centre user reports & Discord Bot resync triggers.
CREATE TABLE IF NOT EXISTS public.highlight_reports (
    id BIGSERIAL PRIMARY KEY,
    match_id BIGINT NOT NULL,
    home_team_name TEXT,
    away_team_name TEXT,
    competition_name TEXT,
    reported_video_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    note TEXT,
    device_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    discord_message_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_highlight_reports_status_created
    ON public.highlight_reports (status, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_highlight_reports_match_video
    ON public.highlight_reports (match_id, reported_video_id);

-- Allow PostgREST web_anon role to submit and read reports (status transitions remain backend-only via pgxpool).
GRANT SELECT, INSERT ON public.highlight_reports TO web_anon;
GRANT USAGE, SELECT ON SEQUENCE public.highlight_reports_id_seq TO web_anon;
GRANT ALL ON public.highlight_reports TO fc_operations;
GRANT USAGE, SELECT ON SEQUENCE public.highlight_reports_id_seq TO fc_operations;
GRANT ALL ON public.highlight_reports TO postgres;
GRANT USAGE, SELECT ON SEQUENCE public.highlight_reports_id_seq TO postgres;

NOTIFY pgrst, 'reload schema';
