-- +goose Up
-- Official national federation channels found with the YouTube Data API (title, country, subscribers) for entries cleared in 00021.
UPDATE public.supported_clubs SET youtube_channel_id='UCVoNfzLtczc_TV8-xKjcmKg', youtube_handle='@tff', updated_at=NOW() WHERE name='Turkey' AND youtube_channel_id IS NULL;
UPDATE public.supported_clubs SET youtube_channel_id='UCbG-IYEesqzV-vxZILoKY2w', youtube_handle='@prensaalbirroja', updated_at=NOW() WHERE name='Paraguay' AND youtube_channel_id IS NULL;
UPDATE public.supported_clubs SET youtube_channel_id='UCGgpc3VgPb2KfR7Wc40uw5g', youtube_handle='@laselecrc', updated_at=NOW() WHERE name='Costa Rica' AND youtube_channel_id IS NULL;
UPDATE public.supported_clubs SET youtube_channel_id='UCixnk3S2e_g1w1V1eOCa6YA', youtube_handle='@nfsbihofficial8465', updated_at=NOW() WHERE name='Bosnia and Herzegovina' AND youtube_channel_id IS NULL;
UPDATE public.supported_clubs SET youtube_channel_id='UCVEMj1pkKkorrSnikMkEFYA', youtube_handle='@safadotnet', updated_at=NOW() WHERE name='South Africa' AND youtube_channel_id IS NULL;

-- +goose Down
SELECT 1;
