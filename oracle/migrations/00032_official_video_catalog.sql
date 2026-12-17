-- +goose Up
-- Catalog of uploads from official channels. Matching reads it first, so a video that already exists is found
-- without spending search quota. Details (duration, regions, embed) are fetched only for matching candidates.
CREATE TABLE IF NOT EXISTS public.official_videos (
    video_id     TEXT PRIMARY KEY,
    channel_id   TEXT NOT NULL,
    title        TEXT NOT NULL,
    published_at TIMESTAMPTZ NOT NULL,
    seen_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_official_videos_channel ON public.official_videos (channel_id, published_at);

ALTER TABLE public.official_channels ADD COLUMN IF NOT EXISTS scanned_through TIMESTAMPTZ;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.official_videos TO fc_operations;

-- +goose Down
DROP TABLE IF EXISTS public.official_videos;
ALTER TABLE public.official_channels DROP COLUMN IF EXISTS scanned_through;
