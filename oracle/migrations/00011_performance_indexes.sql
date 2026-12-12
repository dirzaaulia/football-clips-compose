-- +goose Up
-- Performance indexes for hot daemon, PostgREST, and Admin Telemetry queries.

CREATE INDEX IF NOT EXISTS idx_matches_utc_date
    ON public.matches (utc_date DESC);

CREATE INDEX IF NOT EXISTS idx_matches_live_upcoming
    ON public.matches (utc_date ASC)
    WHERE status IN ('SCHEDULED', 'TIMED', 'IN_PLAY', 'PAUSED', 'HALFTIME');

CREATE INDEX IF NOT EXISTS idx_matches_archive_backfill
    ON public.matches (utc_date DESC)
    WHERE status = 'FINISHED' AND highlight_video_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_worker_events_timestamp_desc
    ON public.worker_events (timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_device_club_follows_updated_at
    ON public.device_club_follows (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_device_club_follows_club_id
    ON public.device_club_follows (club_id);

CREATE INDEX IF NOT EXISTS idx_app_sessions_last_active
    ON public.app_sessions (last_active DESC);
