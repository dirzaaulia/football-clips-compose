package postgres

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const seasonFinishedSQL = `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_highlight_video_id, backup_youtube_region_info, highlight_videos::text
		FROM matches
		WHERE status = 'FINISHED' AND utc_date <= NOW() AND season = public.active_season()
		ORDER BY competition_id, utc_date DESC`

// GetSeasonFinishedMatches returns every finished match of the active season.
func (r *Repository) GetSeasonFinishedMatches(ctx context.Context) ([]domain.Match, error) {
	matches, err := r.queryHighlightMatches(ctx, seasonFinishedSQL)
	if err != nil {
		return nil, fmt.Errorf("season finished matches: %w", err)
	}
	return matches, nil
}
