-- +goose Up
-- Hapoel Be'er Sheva official channel (Wikidata Q986529 P2397, confirmed by YouTube Data API channels.list).
UPDATE public.supported_clubs SET youtube_channel_id='UCNm-8pzv9gl5N7ioPXfU8_A', youtube_handle='@officehb7', updated_at=NOW()
WHERE name='Hapoel Be''er' AND youtube_channel_id IS NULL;

-- +goose Down
SELECT 1;
