-- +goose Up
-- like_count was a snapshot taken at ingest and never refreshed. Keep live engagement stats with a freshness stamp;
-- hidden like counts are NULL (not 0).
ALTER TABLE public.football_shorts ALTER COLUMN like_count DROP NOT NULL;
ALTER TABLE public.football_shorts ALTER COLUMN like_count DROP DEFAULT;
ALTER TABLE public.football_shorts ADD COLUMN IF NOT EXISTS view_count BIGINT;
ALTER TABLE public.football_shorts ADD COLUMN IF NOT EXISTS stats_updated_at TIMESTAMPTZ;
-- Snapshot values are unverified until the first refresh.
UPDATE public.football_shorts SET like_count = NULL WHERE stats_updated_at IS NULL;

-- +goose Down
SELECT 1;
