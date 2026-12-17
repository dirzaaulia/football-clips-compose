-- +goose Up
-- Club channel previews and post-match voices were counted as highlights that play everywhere.
UPDATE public.highlight_taxonomy
SET terms = terms || '["die stimmen", "stimmen zum", "intervju"]'::jsonb, updated_at = now()
WHERE id = 'interview_global' AND NOT terms @> '["die stimmen"]'::jsonb;

UPDATE public.highlight_taxonomy
SET terms = terms || '["avant match", "avant-match"]'::jsonb, updated_at = now()
WHERE id = 'preview_global' AND NOT terms @> '["avant match"]'::jsonb;

-- +goose Down
UPDATE public.highlight_taxonomy
SET terms = terms - 'die stimmen' - 'stimmen zum' - 'intervju', updated_at = now()
WHERE id = 'interview_global';

UPDATE public.highlight_taxonomy
SET terms = terms - 'avant match', updated_at = now()
WHERE id = 'preview_global';
