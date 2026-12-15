package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5"
)

const upsertStandingSQL = `
		INSERT INTO standings (
			id, competition_code, position, team_id, team_name, team_short_name,
			crest_url, played_games, won, draw, lost, points,
			goals_for, goals_against, goal_difference, season, form, updated_at
		) VALUES (
			$1, $2, $3, $4, $5, $6,
			$7, $8, $9, $10, $11, $12,
			$13, $14, $15, $16, $17, $18
		)
		ON CONFLICT (id) DO UPDATE SET
			position = EXCLUDED.position,
			team_name = EXCLUDED.team_name,
			team_short_name = COALESCE(EXCLUDED.team_short_name, standings.team_short_name),
			crest_url = COALESCE(EXCLUDED.crest_url, standings.crest_url),
			played_games = EXCLUDED.played_games,
			won = EXCLUDED.won,
			draw = EXCLUDED.draw,
			lost = EXCLUDED.lost,
			points = EXCLUDED.points,
			goals_for = EXCLUDED.goals_for,
			goals_against = EXCLUDED.goals_against,
			goal_difference = EXCLUDED.goal_difference,
			season = EXCLUDED.season,
			form = EXCLUDED.form,
			updated_at = EXCLUDED.updated_at`

// UpsertStandings batch upserts league table entries into PostgreSQL standings.
func (r *Repository) UpsertStandings(ctx context.Context, entries []domain.StandingEntry) error {
	if len(entries) == 0 {
		return nil
	}
	batch := &pgx.Batch{}
	now := time.Now().UTC()
	for _, e := range entries {
		batch.Queue(upsertStandingSQL,
			e.ID, e.CompetitionCode, e.Position, e.TeamID, e.TeamName, e.TeamShortName,
			e.CrestURL, e.PlayedGames, e.Won, e.Draw, e.Lost, e.Points,
			e.GoalsFor, e.GoalsAgainst, e.GoalDifference, e.Season, e.Form, now,
		)
	}
	return r.execBatch(ctx, batch, "batch upsert standings")
}

// GetTeamFormFromMatches computes 5-match form guide (W, D, L) for clubs in a league.
func (r *Repository) GetTeamFormFromMatches(ctx context.Context, compCode string) (map[string]string, error) {
	season := domain.ActiveSeason(time.Now().UTC())
	rows, err := r.pool.Query(ctx, `
		SELECT home_team_name, away_team_name, home_score, away_score
		FROM matches
		WHERE competition_id = $1
		  AND season = $2
		  AND status = 'FINISHED'
		  AND home_score IS NOT NULL
		  AND away_score IS NOT NULL
		ORDER BY utc_date DESC
		LIMIT 150`, compCode, season)
	if err != nil {
		return nil, fmt.Errorf("query form matches %s: %w", compCode, err)
	}
	defer rows.Close()

	history := formHistory{}
	for rows.Next() {
		var home, away string
		var hScore, aScore int
		if err := rows.Scan(&home, &away, &hScore, &aScore); err != nil {
			return nil, fmt.Errorf("scan form match: %w", err)
		}
		history.record(home, away, hScore, aScore)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate form matches %s: %w", compCode, err)
	}
	return history.formGuide(), nil
}

// formHistory collects up to five most-recent results per normalised team name,
// fed newest-first.
type formHistory map[string][]string

func (h formHistory) record(home, away string, hScore, aScore int) {
	hRes, aRes := "D", "D"
	if hScore > aScore {
		hRes, aRes = "W", "L"
	} else if aScore > hScore {
		hRes, aRes = "L", "W"
	}
	h.push(home, hRes)
	h.push(away, aRes)
}

func (h formHistory) push(team, result string) {
	key := strings.ToLower(strings.TrimSpace(team))
	if len(h[key]) < 5 {
		h[key] = append(h[key], result)
	}
}

// formGuide returns oldest-to-newest comma-joined results per team.
func (h formHistory) formGuide() map[string]string {
	out := make(map[string]string, len(h))
	for team, results := range h {
		for i, j := 0, len(results)-1; i < j; i, j = i+1, j-1 {
			results[i], results[j] = results[j], results[i]
		}
		out[team] = strings.Join(results, ",")
	}
	return out
}
