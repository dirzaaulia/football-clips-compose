-- +goose Up
-- +goose StatementBegin
ALTER TABLE public.editorial_articles
    ALTER COLUMN author_role SET DEFAULT 'Founder & Football Fan';

ALTER TABLE public.editorial_articles
    ALTER COLUMN author_bio SET DEFAULT 'Independent football fan and developer sharing straightforward match reports, fixtures, and official highlights on Football Highlights & Clips.';
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
ALTER TABLE public.editorial_articles
    ALTER COLUMN author_role SET DEFAULT 'Lead Tactical Analyst & Football Editor';

ALTER TABLE public.editorial_articles
    ALTER COLUMN author_bio SET DEFAULT 'Software architect and tactical football analyst specializing in European spatial metrics, Zone 14 progression, and Expected Goals modeling.';
-- +goose StatementEnd
