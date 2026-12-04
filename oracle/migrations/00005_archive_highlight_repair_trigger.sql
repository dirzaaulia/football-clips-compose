-- +goose Up
-- Allow highlight repair & re-sync updates on archive seasons (< 2026) while keeping
-- DELETE and core match metadata (scores, teams, dates, status, season) strictly immutable.

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.protect_archive_matches_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.season IS NOT NULL AND OLD.season < 2026 THEN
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
-- +goose StatementBegin
CREATE OR REPLACE FUNCTION public.protect_archive_matches_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.season IS NOT NULL AND OLD.season < 2026 THEN
        RETURN NULL;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd
