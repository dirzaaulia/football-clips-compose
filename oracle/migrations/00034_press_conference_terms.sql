-- +goose Up
-- German press conference titles such as "PK nach Mainz" were treated as highlight candidates.
UPDATE public.highlight_taxonomy
SET terms = terms || '["pk nach", "pk zum", "pk zur", "die pk"]'::jsonb, updated_at = now()
WHERE id = 'press_conference_global' AND NOT terms @> '["pk nach"]'::jsonb;

-- +goose Down
UPDATE public.highlight_taxonomy
SET terms = terms - 'pk nach' - 'pk zum' - 'pk zur' - 'die pk', updated_at = now()
WHERE id = 'press_conference_global';
