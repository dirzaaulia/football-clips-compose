-- +goose Up
-- +goose StatementBegin
-- One-off cleanup of 732 season=2024 rows created by a mistaken fc-ingest run on 2026-12-19 (windows started
-- 2025-02-01 and ESPN labels 2024/25 as season 2024). Archive scope is 2025 and 2026 only.
-- Safety: the trg_protect_archive_matches trigger is disabled only inside this transaction, only rows that are
-- season 2024, have no highlight and were written by that ingest run are deleted, and the migration aborts
-- if the matched row count is outside the audited range.
DO $$
DECLARE
    n integer;
BEGIN
    SELECT COUNT(*) INTO n
    FROM public.matches
    WHERE season = 2024
      AND (highlight_video_id IS NULL OR highlight_video_id = '')
      AND updated_at >= TIMESTAMPTZ '2026-12-19 23:50:00+00'
      AND updated_at <  TIMESTAMPTZ '2026-12-20 00:05:00+00';
    IF n = 0 THEN
        RETURN;
    END IF;
    IF n < 700 OR n > 760 THEN
        RAISE EXCEPTION 'season 2024 cleanup aborted: matched % rows, expected about 732', n;
    END IF;

    ALTER TABLE public.matches DISABLE TRIGGER trg_protect_archive_matches;

    DELETE FROM public.matches
    WHERE season = 2024
      AND (highlight_video_id IS NULL OR highlight_video_id = '')
      AND updated_at >= TIMESTAMPTZ '2026-12-19 23:50:00+00'
      AND updated_at <  TIMESTAMPTZ '2026-12-20 00:05:00+00';

    ALTER TABLE public.matches ENABLE TRIGGER trg_protect_archive_matches;
END
$$;
-- +goose StatementEnd

-- +goose Down
-- Irreversible data cleanup; re-ingest with the correct season window if ever needed.
SELECT 1;
