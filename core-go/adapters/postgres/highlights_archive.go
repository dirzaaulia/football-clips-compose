package postgres

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// archiveBackfillSQL selects archive/older finished matches eligible for backfill.
// Read-only: archive rows (season < public.active_season()) are never deleted here.
const archiveBackfillSQL = `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_highlight_video_id, backup_youtube_region_info
		FROM matches
		WHERE status = 'FINISHED'
		  AND utc_date <= NOW()
		  AND (season < public.active_season() OR utc_date < NOW() - INTERVAL '45 days')
		  AND (youtube_region_info IS NULL OR (
		      (youtube_region_info->>'terminal') IS DISTINCT FROM 'true'
		      AND (youtube_region_info->>'status') IS DISTINCT FROM 'OPTIMAL_LINKED'
		  ))
		  AND COALESCE((youtube_region_info->>'sweep_count')::int, 0) < 8
		  AND (
		      (highlight_video_id IS NULL OR highlight_video_id = '')
		      OR COALESCE((youtube_region_info->>'embeddable')::boolean, false) = false
		      OR COALESCE((youtube_region_info->>'watchability_pct')::float, 0.0) < 99.9
		  )
		ORDER BY
		    CASE WHEN season >= public.active_season() THEN 0 ELSE 1 END ASC,
		    CASE WHEN highlight_video_id IS NULL OR highlight_video_id = '' THEN 0 ELSE 1 END ASC,
		    last_youtube_check ASC NULLS FIRST,
		    utc_date DESC
		LIMIT $1`

// GetArchiveBackfillHighlights returns older/archive finished matches needing highlight backfill or upgrades
// when surplus daily YouTube quota is available.
func (r *Repository) GetArchiveBackfillHighlights(ctx context.Context, limit int) ([]domain.Match, error) {
	rows, err := r.pool.Query(ctx, archiveBackfillSQL, limit)
	if err != nil {
		return nil, fmt.Errorf("query archive backfill highlights: %w", err)
	}
	defer rows.Close()
	matches, err := scanHighlightCandidates(rows)
	if err != nil {
		return nil, fmt.Errorf("archive backfill highlights: %w", err)
	}
	return matches, nil
}
