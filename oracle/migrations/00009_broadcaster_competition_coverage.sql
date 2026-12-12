-- Expand broadcaster competition coverage to domestic leagues & cups (beyond international breaks),
-- add verified UK/US/EU broadcasters (BBC Sport, TNT Sports, ESPN), and clear premature CDR UNAVAILABLE locks.

UPDATE public.broadcasters SET competitions = competitions || '["FAC","EFL"]'::jsonb WHERE channel_id = 'UCfYxZOdUz-zwmsjVKplsKxQ' AND NOT (competitions ? 'FAC');
UPDATE public.broadcasters SET competitions = competitions || '["CDR"]'::jsonb WHERE channel_id = 'UC5KgQoGxsCJ6zVwetWvqEEQ' AND NOT (competitions ? 'CDR');
UPDATE public.broadcasters SET competitions = competitions || '["PD","CDR"]'::jsonb WHERE channel_id = 'UCPgvCUSmHWm2177LkwLtZQw' AND NOT (competitions ? 'CDR');
UPDATE public.broadcasters SET competitions = competitions || '["BL1","DFB","CL","SA","FL1"]'::jsonb WHERE channel_id = 'UCB-GdMjyokO9lZkKU_oIK6g' AND NOT (competitions ? 'BL1');
UPDATE public.broadcasters SET competitions = competitions || '["BL1","DFB"]'::jsonb WHERE channel_id = 'UCRFsyeKu07-LnHDG44O6uCA' AND NOT (competitions ? 'BL1');
UPDATE public.broadcasters SET competitions = competitions || '["SA","CIT","CL","EL","ECL"]'::jsonb WHERE channel_id = 'UCAvNr5DMVncoJnJAotXOjOQ' AND NOT (competitions ? 'SA');
UPDATE public.broadcasters SET competitions = competitions || '["FL1"]'::jsonb WHERE channel_id = 'UCCio4yaFxDNGMHu9CE0PYJg' AND NOT (competitions ? 'FL1');
UPDATE public.broadcasters SET competitions = competitions || '["PPL"]'::jsonb WHERE channel_id = 'UCINrlkmrXi4a-kOl6unb51A' AND NOT (competitions ? 'PPL');
UPDATE public.broadcasters SET competitions = competitions || '["DED","CL","EL","ECL"]'::jsonb WHERE channel_id = 'UCv4re-peeCgLz3m1OJcZirA' AND NOT (competitions ? 'DED');
UPDATE public.broadcasters SET competitions = competitions || '["TUR1"]'::jsonb WHERE channel_id = 'UCebdo7-2NdjcktKzco64iNw' AND NOT (competitions ? 'TUR1');
UPDATE public.broadcasters SET competitions = competitions || '["MLS","MEX1","SPL"]'::jsonb WHERE channel_id = 'UCvQrivswRDGK0lZ_AcUHp8g' AND NOT (competitions ? 'MLS');
UPDATE public.broadcasters SET competitions = competitions || '["MEX1","MLS"]'::jsonb WHERE channel_id = 'UCy5wECS1fIpQbwKawR3908A' AND NOT (competitions ? 'MLS');
UPDATE public.broadcasters SET competitions = competitions || '["BRA","LIB","SUD"]'::jsonb WHERE channel_id = 'UCZiYbVptd3PVPf4f6eR6UaQ' AND NOT (competitions ? 'BRA');
UPDATE public.broadcasters SET competitions = competitions || '["BRA","PL","PD","SA","BL1","FL1","LIB","SUD"]'::jsonb WHERE channel_id = 'UCw5-xj3AKqEizC7MvHaIPqA' AND NOT (competitions ? 'BRA');
UPDATE public.broadcasters SET competitions = competitions || '["SPL","ACL","ACL2","PL","PD","CL"]'::jsonb WHERE channel_id = 'UCJUCcJUeh0Cz2xyKwkw5Q1w' AND NOT (competitions ? 'SPL');
UPDATE public.broadcasters SET competitions = competitions || '["SPL","ACL","ACL2"]'::jsonb WHERE channel_id = 'UCXichv4XKps2gKNGh7yVPIw' AND NOT (competitions ? 'SPL');
UPDATE public.broadcasters SET competitions = competitions || '["PL","FAC","CL"]'::jsonb WHERE channel_id = 'UCGx26yfN8hc1n_wPZA8Seqw' AND NOT (competitions ? 'FAC');
UPDATE public.broadcasters SET competitions = competitions || '["FAC","BL1","CL"]'::jsonb WHERE channel_id = 'UC_WKb6N9iTGc77hxwXLDrbA' AND NOT (competitions ? 'FAC');
UPDATE public.broadcasters SET competitions = competitions || '["JPN1","ACL","ACL2"]'::jsonb WHERE channel_id = 'UCyeDNNizMGbVsn_8Ttc3FIw' AND NOT (competitions ? 'JPN1');

INSERT INTO public.broadcasters (broadcaster_id, name, channel_handle, channel_id, competitions, allowed_countries, status)
VALUES
    ('bbc_sport', 'BBC Sport', '@BBCSport', 'UCW6-BQWFA70Dyyc7ZpZ9Xlg', '["FAC","PL","UNL","WCQ_UEFA","FRI"]'::jsonb, '["GB","IE"]'::jsonb, 'active'),
    ('tnt_sports', 'TNT Sports', '@TNTSports', 'UC4i_9WvfPRTuRFFb74YM1Mg', '["PL","FAC","CL","EL","ECL"]'::jsonb, '["GB","IE"]'::jsonb, 'active'),
    ('espn_fc', 'ESPN FC', '@ESPNFC', 'UC6c1z7bA__85CIWZ_jpCK-Q', '["DED","FAC","CDR","PL","PD","BL1","FL1","MLS","BRA"]'::jsonb, '["US","NL"]'::jsonb, 'active')
ON CONFLICT (broadcaster_id) DO UPDATE SET
    channel_handle = EXCLUDED.channel_handle,
    channel_id = EXCLUDED.channel_id,
    competitions = EXCLUDED.competitions,
    allowed_countries = EXCLUDED.allowed_countries,
    status = 'active';

-- Re-queue prematurely locked Week 1 Dec Copa del Rey matches for recovery sweep.
UPDATE public.matches
SET youtube_region_info = '{"sweep_count": 0}'::jsonb,
    last_youtube_check = NULL,
    updated_at = NOW()
WHERE id IN (401936408, 401936422)
  AND season >= 2026
  AND highlight_video_id IS NULL;
