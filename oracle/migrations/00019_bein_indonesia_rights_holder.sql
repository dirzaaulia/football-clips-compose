-- +goose Up
-- beIN SPORTS Indonesia (@beinsportsid, 2.76M subscribers, uploads match highlights for LaLiga and UEFA club competitions).
-- Rights: beIN Media Group extended UEFA Champions League, Europa League and Conference League rights across MENA and
-- Asia (including Indonesia, non-exclusive) until the end of 2026/27 (Sportcal, OTTVerse, AVIA), and LaLiga until 2026/27.
INSERT INTO public.broadcasters
    (broadcaster_id, name, channel_handle, channel_id, allowed_countries, competitions, status, contract_start_year, contract_end_year)
VALUES
    ('bein_sports_id', 'beIN SPORTS Indonesia', '@beinsportsid', 'UCViN2fPWI6zuZDXwn0O54xg', '["ID"]'::jsonb,
     '["CL","EL","ECL","PD"]'::jsonb, 'ACTIVE', 2024, 2027)
ON CONFLICT (broadcaster_id) DO UPDATE SET
    channel_id = EXCLUDED.channel_id, competitions = EXCLUDED.competitions, status = EXCLUDED.status,
    contract_start_year = EXCLUDED.contract_start_year, contract_end_year = EXCLUDED.contract_end_year;

-- +goose Down
SELECT 1;
