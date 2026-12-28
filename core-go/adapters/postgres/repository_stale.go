package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// AutoFinishStaleMatches transitions non-terminal matches older than cutoff past kickoff to FINISHED.
func (r *Repository) AutoFinishStaleMatches(ctx context.Context, cutoff time.Duration) (int64, error) {
	secs := int64(cutoff.Seconds())
	if secs <= 0 {
		secs = 10800
	}
	query := `
		UPDATE matches
		SET status = 'FINISHED', updated_at = NOW()
		WHERE status IN ('TIMED', 'IN_PLAY', 'PAUSED', 'SCHEDULED')
		  AND utc_date < NOW() - ($1 * INTERVAL '1 second')
		  AND season >= public.active_season()`
	tag, err := r.pool.Exec(ctx, query, secs)
	if err != nil {
		return 0, fmt.Errorf("auto-finish stale matches: %w", err)
	}
	return tag.RowsAffected(), nil
}

// GetStaleNonTerminalMatches returns stale non-terminal matches and recent finished ones with no score, for ESPN reconciliation.
func (r *Repository) GetStaleNonTerminalMatches(ctx context.Context, cutoff time.Duration) ([]domain.Match, error) {
	secs := max(int64(cutoff.Seconds()), 9000)
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_id, home_team_name, home_team_crest,
		       away_team_id, away_team_name, away_team_crest,
		       home_score, away_score, display_clock, season
		FROM matches
		WHERE ((status IN ('TIMED', 'IN_PLAY', 'PAUSED', 'SCHEDULED') AND utc_date < NOW() - ($1 * INTERVAL '1 second'))
		       OR (status = 'FINISHED' AND (home_score IS NULL OR away_score IS NULL)
		           AND utc_date > NOW() - INTERVAL '14 days'))
		  AND season >= public.active_season()
		ORDER BY utc_date ASC
		LIMIT 25`
	rows, err := r.pool.Query(ctx, query, secs)
	if err != nil {
		return nil, fmt.Errorf("query stale non-terminal matches: %w", err)
	}
	defer rows.Close()
	var results []domain.Match
	for rows.Next() {
		var m domain.Match
		if err := rows.Scan(
			&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
			&m.HomeTeamID, &m.HomeTeamName, &m.HomeTeamCrest,
			&m.AwayTeamID, &m.AwayTeamName, &m.AwayTeamCrest,
			&m.HomeScore, &m.AwayScore, &m.DisplayClock, &m.Season,
		); err != nil {
			return nil, fmt.Errorf("scan stale match: %w", err)
		}
		results = append(results, m)
	}
	return results, rows.Err()
}
