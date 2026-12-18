-- +goose Up
-- More regional UEFA rights holders, found by searching real finished matches (Barcelona-Man City, LASK-Fenerbahce,
-- Anderlecht-Hoffenheim, Lens-Bodo/Glimt) in local languages. Each uploads the match highlight limited by YouTube to its
-- own territory, so country lists come from YouTube itself.
INSERT INTO public.official_channels (channel_id, title, status, verified_at, note)
VALUES
    ('UCJQj2lbG_3w8UrncJd7JZXw', 'WOWOWサッカー official', 'active', now(), 'UEFA rights holder, Japan broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UCOQNJjhXwvAScuELTT_i7cQ', 'Sony LIV', 'active', now(), 'UEFA rights holder, India broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UCuVCoiOIIjc6waB9NQ_wBRA', 'CANAL+ Sport Austria', 'active', now(), 'UEFA rights holder, Austria broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UCTVB8m2FcbwBsi6DHsGSuVw', 'CANAL+ SPORT', 'active', now(), 'UEFA rights holder, Poland broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UC5lTL8kVzVutiZCIQTDX7mQ', 'Servus Fußball', 'active', now(), 'UEFA rights holder, Austria broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UC-SYaiaBb5P-xcNTzcvkqkA', 'Arena Sport TV', 'active', now(), 'UEFA rights holder, Serbia and the Balkans broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UCOcpQtLrtd7TzCrphslYfUQ', 'Nova Sport', 'active', now(), 'UEFA rights holder, Czechia and Slovakia broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UCjuyq44hUUh0BKa7y4r5OiQ', 'Prima Sport', 'active', now(), 'UEFA rights holder, Romania broadcaster; match highlights with YouTube country list verified 2026-12-18'),
    ('UCcdFRvWRLgO3hOWlw4Ttb_g', 'Digi Sport', 'active', now(), 'UEFA rights holder, Romania broadcaster; match highlights with YouTube country list verified 2026-12-18')
ON CONFLICT (channel_id) DO UPDATE SET status = 'active', verified_at = now();

INSERT INTO public.channel_assignments (channel_id, scope, scope_id, tier, priority, allowed_countries, season_from)
SELECT c.channel_id, 'competition', comp.id, 2, 20, '[]'::jsonb, 0
FROM public.official_channels c
CROSS JOIN (VALUES ('CL'), ('EL'), ('ECL')) AS comp (id)
WHERE c.channel_id IN (
    'UCJQj2lbG_3w8UrncJd7JZXw',
    'UCOQNJjhXwvAScuELTT_i7cQ',
    'UCuVCoiOIIjc6waB9NQ_wBRA',
    'UCTVB8m2FcbwBsi6DHsGSuVw',
    'UC5lTL8kVzVutiZCIQTDX7mQ',
    'UC-SYaiaBb5P-xcNTzcvkqkA',
    'UCOcpQtLrtd7TzCrphslYfUQ',
    'UCjuyq44hUUh0BKa7y4r5OiQ',
    'UCcdFRvWRLgO3hOWlw4Ttb_g')
ON CONFLICT DO NOTHING;

-- +goose Down
DELETE FROM public.channel_assignments
WHERE channel_id IN (
    'UCJQj2lbG_3w8UrncJd7JZXw',
    'UCOQNJjhXwvAScuELTT_i7cQ',
    'UCuVCoiOIIjc6waB9NQ_wBRA',
    'UCTVB8m2FcbwBsi6DHsGSuVw',
    'UC5lTL8kVzVutiZCIQTDX7mQ',
    'UC-SYaiaBb5P-xcNTzcvkqkA',
    'UCOcpQtLrtd7TzCrphslYfUQ',
    'UCjuyq44hUUh0BKa7y4r5OiQ',
    'UCcdFRvWRLgO3hOWlw4Ttb_g');
DELETE FROM public.official_channels
WHERE channel_id IN (
    'UCJQj2lbG_3w8UrncJd7JZXw',
    'UCOQNJjhXwvAScuELTT_i7cQ',
    'UCuVCoiOIIjc6waB9NQ_wBRA',
    'UCTVB8m2FcbwBsi6DHsGSuVw',
    'UC5lTL8kVzVutiZCIQTDX7mQ',
    'UC-SYaiaBb5P-xcNTzcvkqkA',
    'UCOcpQtLrtd7TzCrphslYfUQ',
    'UCjuyq44hUUh0BKa7y4r5OiQ',
    'UCcdFRvWRLgO3hOWlw4Ttb_g');
