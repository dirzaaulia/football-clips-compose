-- +goose Up
-- Post-match shows, press conferences and behind the scenes videos were linked as match highlights.
UPDATE public.highlight_taxonomy
SET terms = terms || '["po meczu", "maç sonu basın", "maç sonu açıklama", "bugün günlerden", "pós-jogo", "matchday-pk", "nakon utakmice", "press konferencija", "mətbuat konfrans"]'::jsonb, updated_at = now()
WHERE id = 'press_conference_global' AND NOT terms @> '["po meczu"]'::jsonb;

UPDATE public.highlight_taxonomy
SET terms = terms || '["kulisy", "pitchside scf", "aftermovie", "sc on tour", "football film", "refcam", "super-fan"]'::jsonb, updated_at = now()
WHERE id = 'training_bts_global' AND NOT terms @> '["kulisy"]'::jsonb;

UPDATE public.highlight_taxonomy
SET terms = terms || '["hot take", "verdict", "transfer update"]'::jsonb, updated_at = now()
WHERE id = 'studio_debate_global' AND NOT terms @> '["hot take"]'::jsonb;

UPDATE public.highlight_taxonomy
SET terms = terms || '["after the match", "réaction d", "zona mixta"]'::jsonb, updated_at = now()
WHERE id = 'interview_global' AND NOT terms @> '["after the match"]'::jsonb;

UPDATE public.highlight_taxonomy
SET terms = terms || '["перед матчем", "transmisja"]'::jsonb, updated_at = now()
WHERE id = 'preview_global' AND NOT terms @> '["transmisja"]'::jsonb;

-- +goose Down
UPDATE public.highlight_taxonomy
SET terms = terms - 'po meczu' - 'maç sonu basın' - 'maç sonu açıklama' - 'bugün günlerden' - 'pós-jogo' - 'matchday-pk' - 'nakon utakmice' - 'press konferencija' - 'mətbuat konfrans', updated_at = now()
WHERE id = 'press_conference_global';

UPDATE public.highlight_taxonomy
SET terms = terms - 'kulisy' - 'pitchside scf' - 'aftermovie' - 'sc on tour' - 'football film' - 'refcam' - 'super-fan', updated_at = now()
WHERE id = 'training_bts_global';

UPDATE public.highlight_taxonomy
SET terms = terms - 'hot take' - 'verdict' - 'transfer update', updated_at = now()
WHERE id = 'studio_debate_global';

UPDATE public.highlight_taxonomy
SET terms = terms - 'after the match' - 'réaction d' - 'zona mixta', updated_at = now()
WHERE id = 'interview_global';

UPDATE public.highlight_taxonomy
SET terms = terms - 'перед матчем' - 'transmisja', updated_at = now()
WHERE id = 'preview_global';
