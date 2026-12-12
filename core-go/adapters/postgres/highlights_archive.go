package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// GetArchiveBackfillHighlights returns older/archive finished matches needing highlight backfill or upgrades
// when surplus daily YouTube quota is available.
func (r *Repository) GetArchiveBackfillHighlights(ctx context.Context, limit int) ([]domain.Match, error) {
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_highlight_video_id, backup_youtube_region_info
		FROM matches
		WHERE status = 'FINISHED'
		  AND utc_date <= NOW()
		  AND (season < 2026 OR utc_date < NOW() - INTERVAL '45 days')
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
		    CASE WHEN season >= 2026 THEN 0 ELSE 1 END ASC,
		    CASE WHEN highlight_video_id IS NULL OR highlight_video_id = '' THEN 0 ELSE 1 END ASC,
		    last_youtube_check ASC NULLS FIRST,
		    utc_date DESC
		LIMIT $1`

	rows, err := r.pool.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("query archive backfill highlights: %w", err)
	}
	defer rows.Close()

	var matches []domain.Match
	for rows.Next() {
		var m domain.Match
		var regStr, backupRegStr *string
		err := rows.Scan(
			&m.ID, &m.CompetitionID, &m.CompetitionName, &m.UTCDate, &m.Status,
			&m.HomeTeamName, &m.AwayTeamName, &m.HomeScore, &m.AwayScore,
			&m.Season, &m.UpdatedAt, &m.HomeTeamID, &m.AwayTeamID,
			&m.LastYouTubeCheck, &regStr, &m.HighlightVideoID,
			&m.BackupHighlightVideoID, &backupRegStr,
		)
		if err != nil {
			return nil, fmt.Errorf("scan archive backfill match: %w", err)
		}
		if regStr != nil && *regStr != "" {
			var reg domain.RegionInfo
			if json.Unmarshal([]byte(*regStr), &reg) == nil {
				m.RegionInfo = &reg
			}
		}
		if backupRegStr != nil && *backupRegStr != "" {
			var bReg domain.RegionInfo
			if json.Unmarshal([]byte(*backupRegStr), &bReg) == nil {
				m.BackupRegionInfo = &bReg
			}
		}
		matches = append(matches, m)
	}
	return matches, rows.Err()
}
