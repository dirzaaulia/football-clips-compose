-- +goose Up
-- Restore full daemon (fc_operations) access on tables hardened with RLS in 00046.
-- Without these policies, triggers writing match_videos on every match update fail with RLS violation.
DROP POLICY IF EXISTS fc_operations_all_match_videos ON public.match_videos;
CREATE POLICY fc_operations_all_match_videos ON public.match_videos
    FOR ALL TO fc_operations USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS fc_operations_all_match_highlight_state ON public.match_highlight_state;
CREATE POLICY fc_operations_all_match_highlight_state ON public.match_highlight_state
    FOR ALL TO fc_operations USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS fc_operations_all_contact_inquiries ON public.contact_inquiries;
CREATE POLICY fc_operations_all_contact_inquiries ON public.contact_inquiries
    FOR ALL TO fc_operations USING (true) WITH CHECK (true);

-- +goose Down
DROP POLICY IF EXISTS fc_operations_all_contact_inquiries ON public.contact_inquiries;
DROP POLICY IF EXISTS fc_operations_all_match_highlight_state ON public.match_highlight_state;
DROP POLICY IF EXISTS fc_operations_all_match_videos ON public.match_videos;
