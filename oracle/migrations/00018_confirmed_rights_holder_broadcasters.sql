-- +goose Up
-- Rights holders confirmed by web research on 2026-12-16 and channel ids verified with YouTube channels.list.
-- ge tv: Globo holds Brasileirao rights in both commercial blocs (Libra and FFU) for 2026.
-- Fanatiz: international Liga Profesional (ARG) rights outside Argentina and Brazil, agreement through the 2026 season.
-- Indosiar: Emtek Group is official broadcaster of the BRI Super League (IDN) for 2025/26 and 2026/27.
-- beIN SPORTS NZ: FA Cup live in New Zealand 2025/26; beIN SPORTS NZ and Australia: exclusive LaLiga until 2026/27.
INSERT INTO public.broadcasters
    (broadcaster_id, name, channel_handle, channel_id, allowed_countries, competitions, status, contract_start_year, contract_end_year)
VALUES
    ('ge_tv_br', 'ge tv', '@getv', 'UCgCKagVhzGnZcuP9bSMgMCg', '[]'::jsonb, '["BRA"]'::jsonb, 'ACTIVE', 2026, 2026),
    ('fanatiz_intl', 'Fanatiz', '@fanatiz', 'UCvEJrtUk0C2wh3P-9DOdblA', '[]'::jsonb, '["ARG"]'::jsonb, 'ACTIVE', 2026, 2026),
    ('indosiar_id', 'Indosiar', '@indosiar_ivm', 'UCYqOeAXJm8yV9sJ8Ud3cR7A', '["ID"]'::jsonb, '["IDN"]'::jsonb, 'ACTIVE', 2025, 2027),
    ('bein_sports_nz', 'beIN SPORTS NZ', '@beinsportsnz', 'UCHb1M5Q_v4O42HP8s-ysP0A', '["NZ"]'::jsonb, '["FAC","PD"]'::jsonb, 'ACTIVE', 2025, 2027),
    ('bein_sports_au', 'beIN SPORTS Australia', '@beinsportsaus', 'UCsY7UM8d2sGHhWP_nj7WYjQ', '["AU"]'::jsonb, '["PD"]'::jsonb, 'ACTIVE', 2025, 2027)
ON CONFLICT (broadcaster_id) DO UPDATE SET
    name = EXCLUDED.name, channel_handle = EXCLUDED.channel_handle, channel_id = EXCLUDED.channel_id,
    allowed_countries = EXCLUDED.allowed_countries, competitions = EXCLUDED.competitions, status = EXCLUDED.status,
    contract_start_year = EXCLUDED.contract_start_year, contract_end_year = EXCLUDED.contract_end_year;

-- +goose Down
SELECT 1;
