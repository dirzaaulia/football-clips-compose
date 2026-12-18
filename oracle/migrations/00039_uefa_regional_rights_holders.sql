-- +goose Up
-- Official rights holders that upload UEFA club competition highlights, found by searching real finished matches per region.
-- Each channel's country list comes from YouTube itself (regionRestriction), so no country data is stored here.
INSERT INTO public.official_channels (channel_id, handle, title, status, verified_at, note)
VALUES
    ('UCAr8_yIBSIEsZ5fTIIqIKGQ', '@canalplussportafr', 'CANAL+ Sport Afrique', 'active', now(), 'UEFA rights holder, French-speaking Africa rights holder; verified against YouTube 2026-12-18'),
    ('UC8ggH3zU61XO0nMskSQwZdA', '@canalplussport', 'CANAL+ Sport', 'active', now(), 'UEFA rights holder, France and overseas territories rights holder; verified against YouTube 2026-12-18'),
    ('UCSZ21xyG8w_33KriMM69IxQ', '@daznfootball', 'DAZN Football', 'active', now(), 'UEFA rights holder, DAZN Canada and New Zealand rights holder; verified against YouTube 2026-12-18'),
    ('UC1pS02BkdhdCAlzKjcZTksQ', '@daznportugal', 'DAZN Portugal', 'active', now(), 'UEFA rights holder, Portugal rights holder; verified against YouTube 2026-12-18'),
    ('UC08mnbiC4FykqpHqbEWgFcg', '@espndeportes', 'ESPN Deportes', 'active', now(), 'UEFA rights holder, ESPN Latin America rights holder; verified against YouTube 2026-12-18'),
    ('UCO5-IBVBDXQd6oVgtJTq-FQ', '@espncentroamerica', 'ESPN Centroamerica', 'active', now(), 'UEFA rights holder, ESPN Central America rights holder; verified against YouTube 2026-12-18'),
    ('UCFmMw7yTuLTCuMhpZD5dVsg', '@ESPNFans', 'ESPN Fans', 'active', now(), 'UEFA rights holder, ESPN Latin America rights holder; verified against YouTube 2026-12-18'),
    ('UC4vmPjKs8tJM0HMd9JmgZ-g', '@espnmx', 'ESPN MX', 'active', now(), 'UEFA rights holder, ESPN Mexico rights holder; verified against YouTube 2026-12-18'),
    ('UCqfCJBfrFSO4tZM1LNZTBFQ', '@clarosports', 'Claro Sports', 'active', now(), 'UEFA rights holder, Claro Latin America and Caribbean rights holder; verified against YouTube 2026-12-18'),
    ('UCtm_QoN2SIxwCE-59shX7Qg', '@spotv', 'SPOTV', 'active', now(), 'UEFA rights holder, South Korea broadcaster; verified against YouTube 2026-12-18'),
    ('UC0jPwNs4B7yJySNewHan5hQ', '@stansportfc', 'Stan Sport Football', 'active', now(), 'UEFA rights holder, Australia rights holder; verified against YouTube 2026-12-18'),
    ('UCs-6sCz2LJm1PrWQN4ErsPw', '@tntsportsbr', 'TNT Sports Brasil', 'active', now(), 'UEFA rights holder, Brazil rights holder; verified against YouTube 2026-12-18'),
    ('UCPZOI6QrL73FQXoZEqgvOFA', '@tntsportsmex', 'TNT Sports Mexico', 'active', now(), 'UEFA rights holder, Mexico rights holder; verified against YouTube 2026-12-18'),
    ('UCfYNqluOf8EbQkL44otydMw', '@trtspor', 'TRT SPOR', 'active', now(), 'UEFA rights holder, Turkey broadcaster; verified against YouTube 2026-12-18'),
    ('UCSo19KhHogXxu3sFsOpqrcQ', '@tudn_usa', 'TUDN USA', 'active', now(), 'UEFA rights holder, US Spanish-language rights holder; verified against YouTube 2026-12-18'),
    ('UC5vaBYHzkZvJkjGSNrz5tWQ', '@srfsport', 'SRF Sport', 'active', now(), 'UEFA rights holder, Switzerland public broadcaster; verified against YouTube 2026-12-18'),
    ('UC3yYNOG-s06haLZcc0w8J-A', '@bluesport_fr', 'blue Sport FR', 'active', now(), 'UEFA rights holder, Switzerland (Swisscom) rights holder; verified against YouTube 2026-12-18'),
    ('UClCIWcZNvq15p0Y-E4ToGOw', '@sportstudiofussball', 'sportstudio fussball', 'active', now(), 'UEFA rights holder, Germany public broadcaster (ZDF); verified against YouTube 2026-12-18'),
    ('UCgMUmr7uLDalwVk63Sf6pBw', '@magentasportgr', 'Magenta Sport GR', 'active', now(), 'UEFA rights holder, Greece rights holder; verified against YouTube 2026-12-18'),
    ('UCf8YPuOWXlpTS7RibaJlP4g', '@cbssportsgolazoeurope', 'CBS Sports Golazo - Europe', 'active', now(), 'UEFA rights holder, US rights holder (Paramount+); verified against YouTube 2026-12-18'),
    ('UCZiYbVptd3PVPf4f6eR6UaQ', '@cazetv', 'CazeTV', 'active', now(), 'UEFA rights holder, Brazil licensed broadcaster; verified against YouTube 2026-12-18'),
    ('UCvuPuKPukGd8S2qr4msLAuQ', '@tod_bybein', 'tod', 'active', now(), 'UEFA rights holder, beIN MENA streaming service; verified against YouTube 2026-12-18')
ON CONFLICT (channel_id) DO UPDATE SET status = 'active', verified_at = now();

INSERT INTO public.channel_assignments (channel_id, scope, scope_id, tier, priority, allowed_countries, season_from)
SELECT c.channel_id, 'competition', comp.id, 2, 20, '[]'::jsonb, 0
FROM public.official_channels c
CROSS JOIN (VALUES ('CL'), ('EL'), ('ECL')) AS comp (id)
WHERE c.channel_id IN (
    'UCAr8_yIBSIEsZ5fTIIqIKGQ',
    'UC8ggH3zU61XO0nMskSQwZdA',
    'UCSZ21xyG8w_33KriMM69IxQ',
    'UC1pS02BkdhdCAlzKjcZTksQ',
    'UC08mnbiC4FykqpHqbEWgFcg',
    'UCO5-IBVBDXQd6oVgtJTq-FQ',
    'UCFmMw7yTuLTCuMhpZD5dVsg',
    'UC4vmPjKs8tJM0HMd9JmgZ-g',
    'UCqfCJBfrFSO4tZM1LNZTBFQ',
    'UCtm_QoN2SIxwCE-59shX7Qg',
    'UC0jPwNs4B7yJySNewHan5hQ',
    'UCs-6sCz2LJm1PrWQN4ErsPw',
    'UCPZOI6QrL73FQXoZEqgvOFA',
    'UCfYNqluOf8EbQkL44otydMw',
    'UCSo19KhHogXxu3sFsOpqrcQ',
    'UC5vaBYHzkZvJkjGSNrz5tWQ',
    'UC3yYNOG-s06haLZcc0w8J-A',
    'UClCIWcZNvq15p0Y-E4ToGOw',
    'UCgMUmr7uLDalwVk63Sf6pBw',
    'UCf8YPuOWXlpTS7RibaJlP4g',
    'UCZiYbVptd3PVPf4f6eR6UaQ',
    'UCvuPuKPukGd8S2qr4msLAuQ')
ON CONFLICT DO NOTHING;

-- +goose Down
DELETE FROM public.channel_assignments
WHERE scope = 'competition' AND scope_id IN ('CL', 'EL', 'ECL') AND tier = 2 AND priority = 20 AND channel_id IN (
    'UCAr8_yIBSIEsZ5fTIIqIKGQ',
    'UC8ggH3zU61XO0nMskSQwZdA',
    'UCSZ21xyG8w_33KriMM69IxQ',
    'UC1pS02BkdhdCAlzKjcZTksQ',
    'UC08mnbiC4FykqpHqbEWgFcg',
    'UCO5-IBVBDXQd6oVgtJTq-FQ',
    'UCFmMw7yTuLTCuMhpZD5dVsg',
    'UC4vmPjKs8tJM0HMd9JmgZ-g',
    'UCqfCJBfrFSO4tZM1LNZTBFQ',
    'UCtm_QoN2SIxwCE-59shX7Qg',
    'UC0jPwNs4B7yJySNewHan5hQ',
    'UCs-6sCz2LJm1PrWQN4ErsPw',
    'UCPZOI6QrL73FQXoZEqgvOFA',
    'UCfYNqluOf8EbQkL44otydMw',
    'UCSo19KhHogXxu3sFsOpqrcQ',
    'UC5vaBYHzkZvJkjGSNrz5tWQ',
    'UC3yYNOG-s06haLZcc0w8J-A',
    'UClCIWcZNvq15p0Y-E4ToGOw',
    'UCgMUmr7uLDalwVk63Sf6pBw',
    'UCf8YPuOWXlpTS7RibaJlP4g',
    'UCZiYbVptd3PVPf4f6eR6UaQ',
    'UCvuPuKPukGd8S2qr4msLAuQ');
