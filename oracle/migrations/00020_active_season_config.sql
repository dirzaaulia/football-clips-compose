-- +goose Up
-- Single source of truth for the active season (2026 = 2026/27, 2027 = 2027/28, ...). Seasons before it are the
-- immutable archive. Rollover = UPDATE public.app_config SET value = '2027' WHERE key = 'active_season'.
CREATE TABLE IF NOT EXISTS public.app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
REVOKE ALL ON public.app_config FROM PUBLIC;
INSERT INTO public.app_config (key, value) VALUES ('active_season', '2026') ON CONFLICT (key) DO NOTHING;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.active_season()
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT COALESCE((SELECT value::INT FROM public.app_config WHERE key = 'active_season'), 2026);
$$;
-- +goose StatementEnd
GRANT EXECUTE ON FUNCTION public.active_season() TO PUBLIC;

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.protect_archive_matches_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.season IS NOT NULL AND OLD.season < public.active_season() THEN
        IF TG_OP = 'DELETE' THEN
            RETURN NULL;
        END IF;
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.competition_id IS DISTINCT FROM OLD.competition_id
           OR NEW.competition_name IS DISTINCT FROM OLD.competition_name
           OR NEW.utc_date IS DISTINCT FROM OLD.utc_date
           OR NEW.status IS DISTINCT FROM OLD.status
           OR NEW.home_team_id IS DISTINCT FROM OLD.home_team_id
           OR NEW.away_team_id IS DISTINCT FROM OLD.away_team_id
           OR NEW.home_team_name IS DISTINCT FROM OLD.home_team_name
           OR NEW.away_team_name IS DISTINCT FROM OLD.away_team_name
           OR NEW.home_score IS DISTINCT FROM OLD.home_score
           OR NEW.away_score IS DISTINCT FROM OLD.away_score
           OR NEW.home_penalties IS DISTINCT FROM OLD.home_penalties
           OR NEW.away_penalties IS DISTINCT FROM OLD.away_penalties
           OR NEW.season IS DISTINCT FROM OLD.season THEN
            RETURN NULL;
        END IF;
        RETURN NEW;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd

-- +goose Down
SELECT 1;
