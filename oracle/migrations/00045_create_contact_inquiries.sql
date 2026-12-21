-- +goose Up
-- +goose StatementBegin
CREATE TABLE IF NOT EXISTS public.contact_inquiries (
    id         BIGSERIAL PRIMARY KEY,
    name       TEXT        NOT NULL,
    email      TEXT        NOT NULL,
    category   TEXT        NOT NULL,
    message    TEXT        NOT NULL,
    ip_hash    TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created_at
    ON public.contact_inquiries (created_at DESC);

REVOKE ALL ON TABLE public.contact_inquiries FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE public.contact_inquiries FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE public.contact_inquiries FROM authenticated;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fc_operations') THEN
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.contact_inquiries TO fc_operations;
        GRANT USAGE, SELECT ON SEQUENCE public.contact_inquiries_id_seq TO fc_operations;
    END IF;
END
$$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DROP TABLE IF EXISTS public.contact_inquiries;
-- +goose StatementEnd
