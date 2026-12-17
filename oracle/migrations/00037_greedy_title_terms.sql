-- +goose Up
-- "espn fc", "shocks" and "short" rejected real highlights: the first two now yield to a highlight word.
UPDATE public.highlight_taxonomy
SET terms = terms - 'espn fc' - 'shocks', updated_at = now()
WHERE id = 'studio_debate_global';

INSERT INTO public.highlight_taxonomy (id, category, language, terms, override_if_positive_highlight, rejection_label)
SELECT 'studio_debate_soft_global', category, language, '["espn fc", "shocks"]'::jsonb, true, rejection_label
FROM public.highlight_taxonomy WHERE id = 'studio_debate_global'
ON CONFLICT (id) DO NOTHING;

UPDATE public.highlight_taxonomy
SET terms = (terms - 'short') || '["#short"]'::jsonb, updated_at = now()
WHERE id = 'shorts_reel_global' AND terms @> '["short"]'::jsonb;

-- +goose Down
DELETE FROM public.highlight_taxonomy WHERE id = 'studio_debate_soft_global';

UPDATE public.highlight_taxonomy
SET terms = terms || '["espn fc", "shocks"]'::jsonb, updated_at = now()
WHERE id = 'studio_debate_global';

UPDATE public.highlight_taxonomy
SET terms = (terms - '#short') || '["short"]'::jsonb, updated_at = now()
WHERE id = 'shorts_reel_global';
