-- +goose Up
-- Interview and debrief words in more languages. A highlight word in the same title wins over them.
INSERT INTO public.highlight_taxonomy (id, category, language, terms, override_if_positive_highlight, rejection_label)
VALUES ('interview_extra_global', 'INTERVIEW', 'global',
  '["dichiarazioni", "stimmen der", "le débrief", "maç hikayesi", "nach dem spiel:", "reakcija", "izjave", "изјаве"]'::jsonb,
  true, 'Interview')
ON CONFLICT (id) DO NOTHING;

-- +goose Down
DELETE FROM public.highlight_taxonomy WHERE id = 'interview_extra_global';
