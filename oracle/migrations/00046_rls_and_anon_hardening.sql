-- +goose Up
-- Harden RLS and web_anon privileges on internal/ops/PII tables added in 00041 and 00045.
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contact_inquiries FROM web_anon;

ALTER TABLE public.match_highlight_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.match_highlight_state FROM web_anon;

ALTER TABLE public.match_videos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS match_videos_public_read ON public.match_videos;
CREATE POLICY match_videos_public_read ON public.match_videos FOR SELECT TO PUBLIC USING (true);
GRANT SELECT ON public.match_videos TO web_anon;
REVOKE INSERT, UPDATE, DELETE ON public.match_videos FROM web_anon;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLES FROM web_anon;

-- +goose Down
DROP POLICY IF EXISTS match_videos_public_read ON public.match_videos;
ALTER TABLE public.match_videos DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_highlight_state DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries DISABLE ROW LEVEL SECURITY;
