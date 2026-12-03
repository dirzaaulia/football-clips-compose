-- +goose Up
-- Ensure non-superuser fc_operations role can read/write affiliate_link_cache under RLS.
DROP POLICY IF EXISTS "ops_all_affiliate_link_cache" ON public.affiliate_link_cache;
CREATE POLICY "ops_all_affiliate_link_cache"
    ON public.affiliate_link_cache FOR ALL TO fc_operations
    USING (true) WITH CHECK (true);

-- +goose Down
DROP POLICY IF EXISTS "ops_all_affiliate_link_cache" ON public.affiliate_link_cache;
