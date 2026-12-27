-- +goose Up
-- Seed Arabic team aliases for all 20 Premier League 2026 clubs so regional beIN SPORTS MENA highlights
-- pass TITLE_TEAM_MISMATCH without hardcoding aliases in Go.
INSERT INTO public.team_aliases (team, alias, is_search_name) VALUES
    ('afc bournemouth', 'بورنموث', false),
    ('arsenal', 'أرسنال', false),
    ('arsenal', 'ارسنال', false),
    ('aston villa', 'أستون فيلا', false),
    ('aston villa', 'استون فيلا', false),
    ('brentford', 'برينتفورد', false),
    ('brighton & hove albion', 'برايتون', false),
    ('chelsea', 'تشيلسي', false),
    ('coventry city', 'كوفنتري سيتي', false),
    ('coventry city', 'كوفنتري', false),
    ('crystal palace', 'كريستال بالاس', false),
    ('everton', 'إيفرتون', false),
    ('everton', 'ايفرتون', false),
    ('fulham', 'فولهام', false),
    ('hull city', 'هال سيتي', false),
    ('ipswich town', 'إيبسويتش تاون', false),
    ('ipswich town', 'إبسويتش تاون', false),
    ('ipswich town', 'ايبسويتش', false),
    ('leeds united', 'ليدز يونايتد', false),
    ('leeds united', 'ليدز', false),
    ('liverpool', 'ليفربول', false),
    ('manchester city', 'مانشستر سيتي', false),
    ('manchester united', 'مانشستر يونايتد', false),
    ('newcastle united', 'نيوكاسل يونايتد', false),
    ('newcastle united', 'نيوكاسل', false),
    ('nottingham forest', 'نوتنغهام فورست', false),
    ('nottingham forest', 'نوتينغهام فورست', false),
    ('sunderland', 'سندرلاند', false),
    ('tottenham hotspur', 'توتنهام', false)
ON CONFLICT (team, alias, is_search_name) DO NOTHING;

-- +goose Down
DELETE FROM public.team_aliases
WHERE is_search_name = false
  AND (team, alias) IN (
    ('afc bournemouth', 'بورنموث'),
    ('arsenal', 'أرسنال'),
    ('arsenal', 'ارسنال'),
    ('aston villa', 'أستون فيلا'),
    ('aston villa', 'استون فيلا'),
    ('brentford', 'برينتفورد'),
    ('brighton & hove albion', 'برايتون'),
    ('chelsea', 'تشيلسي'),
    ('coventry city', 'كوفنتري سيتي'),
    ('coventry city', 'كوفنتري'),
    ('crystal palace', 'كريستال بالاس'),
    ('everton', 'إيفرتون'),
    ('everton', 'ايفرتون'),
    ('fulham', 'فولهام'),
    ('hull city', 'هال سيتي'),
    ('ipswich town', 'إيبسويتش تاون'),
    ('ipswich town', 'إبسويتش تاون'),
    ('ipswich town', 'ايبسويتش'),
    ('leeds united', 'ليدز يونايتد'),
    ('leeds united', 'ليدز'),
    ('liverpool', 'ليفربول'),
    ('manchester city', 'مانشستر سيتي'),
    ('manchester united', 'مانشستر يونايتد'),
    ('newcastle united', 'نيوكاسل يونايتد'),
    ('newcastle united', 'نيوكاسل'),
    ('nottingham forest', 'نوتنغهام فورست'),
    ('nottingham forest', 'نوتينغهام فورست'),
    ('sunderland', 'سندرلاند'),
    ('tottenham hotspur', 'توتنهام')
  );
