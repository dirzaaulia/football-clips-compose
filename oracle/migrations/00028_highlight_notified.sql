-- +goose Up
-- A highlight is announced at most once per match. The stamp is set by the live pipeline when it pushes, and by the
-- trigger below on ANY later change of an already linked primary video (audit, repair, resync, manual SQL), so fixing
-- data can never notify users again.
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS highlight_notified_at TIMESTAMPTZ;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.stamp_highlight_announced() RETURNS trigger AS $$
BEGIN
    IF COALESCE(OLD.highlight_video_id, '') <> '' AND NEW.highlight_video_id IS DISTINCT FROM OLD.highlight_video_id THEN
        NEW.highlight_notified_at := COALESCE(OLD.highlight_notified_at, NOW());
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
-- +goose StatementEnd

DROP TRIGGER IF EXISTS trg_stamp_highlight_announced ON public.matches;
CREATE TRIGGER trg_stamp_highlight_announced
    BEFORE UPDATE ON public.matches
    FOR EACH ROW EXECUTE FUNCTION public.stamp_highlight_announced();

-- Active season only: archive rows stay untouched.
UPDATE public.matches m SET highlight_notified_at = NOW()
WHERE m.season = public.active_season()
  AND m.highlight_notified_at IS NULL
  AND (COALESCE(m.highlight_video_id, '') <> ''
       OR EXISTS (SELECT 1 FROM public.fcm_dispatch_log f WHERE f.match_id = m.id AND f.event_type = 'highlight'));

-- +goose Down
DROP TRIGGER IF EXISTS trg_stamp_highlight_announced ON public.matches;
DROP FUNCTION IF EXISTS public.stamp_highlight_announced();
ALTER TABLE public.matches DROP COLUMN IF EXISTS highlight_notified_at;
