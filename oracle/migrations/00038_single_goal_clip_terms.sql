-- +goose Up
-- A clip of one goal is not a match highlight. No positive-highlight override: the "gol" positive term would match every one of these.
INSERT INTO public.highlight_taxonomy (id, category, language, terms, override_if_positive_highlight, rejection_label)
VALUES ('single_goal_clip_global', 'SINGLE_GOAL_CLIP', 'global',
  '["golo ", "gol:", "goal:", "golü", "golüne", "golünü"]'::jsonb, false, 'Single goal clip')
ON CONFLICT (id) DO NOTHING;

-- +goose Down
DELETE FROM public.highlight_taxonomy WHERE id = 'single_goal_clip_global';
