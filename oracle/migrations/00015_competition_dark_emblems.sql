-- +goose Up
-- Ensure all active ESPN-hosted competitions have crisp dark-theme crest URLs (/500-dark/)
-- so black competition logos never collide against dark-mode backgrounds.

UPDATE public.competitions
SET emblem_dark_url = REPLACE(emblem_url, '/leaguelogos/soccer/500/', '/leaguelogos/soccer/500-dark/'),
    updated_at = NOW()
WHERE is_active = TRUE
  AND emblem_url LIKE '%/leaguelogos/soccer/500/%'
  AND (emblem_dark_url IS NULL OR emblem_dark_url = '' OR emblem_dark_url NOT LIKE '%/500-dark/%');
