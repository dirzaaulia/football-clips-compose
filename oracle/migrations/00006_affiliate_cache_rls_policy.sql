-- +goose Up
-- Ensure non-superuser fc_operations role can read/write affiliate_link_cache under RLS.
-- The table is created in 00007; on a fresh database this migration is a no-op and
-- 00007 installs the same policy once the table exists.
-- +goose StatementBegin
DO $$
BEGIN
    IF to_regclass('public.affiliate_link_cache') IS NOT NULL THEN
        DROP POLICY IF EXISTS "ops_all_affiliate_link_cache" ON public.affiliate_link_cache;
        CREATE POLICY "ops_all_affiliate_link_cache"
            ON public.affiliate_link_cache FOR ALL TO fc_operations
            USING (true) WITH CHECK (true);
    END IF;
END $$;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DO $$
BEGIN
    IF to_regclass('public.affiliate_link_cache') IS NOT NULL THEN
        DROP POLICY IF EXISTS "ops_all_affiliate_link_cache" ON public.affiliate_link_cache;
    END IF;
END $$;
-- +goose StatementEnd
