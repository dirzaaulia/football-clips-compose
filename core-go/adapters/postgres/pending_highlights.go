package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const highlightColumns = `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_highlight_video_id, backup_youtube_region_info, highlight_videos::text
		FROM matches
		WHERE status = 'FINISHED'
		  AND utc_date <= NOW()
		  AND season >= public.active_season()
		  AND utc_date >= NOW() - INTERVAL '45 days'`

// pendingHighlightsSQL loads the whole non-terminal window. Eligibility, cooldown and ordering live in
// domain.SelectDueHighlights so the queue and the use case can never disagree.
const pendingHighlightsSQL = highlightColumns + `
		  AND (youtube_region_info->>'terminal') IS DISTINCT FROM 'true'
		ORDER BY utc_date DESC`

const recentFinishedSQL = highlightColumns + `
		  AND utc_date >= NOW() - INTERVAL '15 days'`

// GetPendingHighlights returns up to limit matches that are due for a highlight search.
func (r *Repository) GetPendingHighlights(ctx context.Context, limit int) ([]domain.Match, error) {
	matches, err := r.queryHighlightMatches(ctx, pendingHighlightsSQL)
	if err != nil {
		return nil, fmt.Errorf("pending highlights: %w", err)
	}
	return domain.SelectDueHighlights(matches, time.Now().UTC(), limit), nil
}

// GetRecentFinishedMatches returns the finished matches of the last two telemetry weeks.
func (r *Repository) GetRecentFinishedMatches(ctx context.Context) ([]domain.Match, error) {
	matches, err := r.queryHighlightMatches(ctx, recentFinishedSQL)
	if err != nil {
		return nil, fmt.Errorf("recent finished matches: %w", err)
	}
	return matches, nil
}

func (r *Repository) queryHighlightMatches(ctx context.Context, query string) ([]domain.Match, error) {
	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("query highlight matches: %w", err)
	}
	defer rows.Close()
	return scanHighlightCandidates(rows)
}
