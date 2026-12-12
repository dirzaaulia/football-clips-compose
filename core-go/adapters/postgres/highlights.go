package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// GetPendingHighlights returns finished matches needing a highlight video.
func (r *Repository) GetPendingHighlights(ctx context.Context, limit int) ([]domain.Match, error) {
	query := `
		SELECT id, competition_id, competition_name, utc_date, status,
		       home_team_name, away_team_name, home_score, away_score,
		       season, updated_at, home_team_id, away_team_id,
		       last_youtube_check, youtube_region_info, highlight_video_id,
		       backup_highlight_video_id, backup_youtube_region_info
		FROM matches
		WHERE status = 'FINISHED'
		  AND utc_date <= NOW()
		  AND (youtube_region_info IS NULL OR (
		      (youtube_region_info->>'terminal') IS DISTINCT FROM 'true'
		      AND (youtube_region_info->>'status') IS DISTINCT FROM 'OPTIMAL_LINKED'
		  ))
		  AND season >= 2026
		  AND utc_date >= NOW() - INTERVAL '45 days'
		  AND (
		      (highlight_video_id IS NULL OR highlight_video_id = '')
		      OR (
		          utc_date >= NOW() - INTERVAL '45 days'
		          AND COALESCE((youtube_region_info->>'sweep_count')::int, 0) < 8
		          AND (youtube_region_info->>'target_market_exhausted') IS DISTINCT FROM 'true'
		          AND (
		              jsonb_array_length(COALESCE(youtube_region_info->'allowed', '[]'::jsonb)) BETWEEN 1 AND 248
		              OR jsonb_array_length(COALESCE(youtube_region_info->'blocked', '[]'::jsonb)) > 0
		              OR COALESCE((youtube_region_info->>'watchability_pct')::float, 0.0) < 99.9
		              OR COALESCE((youtube_region_info->>'embeddable')::boolean, false) = false
		              OR (utc_date >= NOW() - INTERVAL '72 hours' AND COALESCE((youtube_region_info->>'tier')::int, 0) = 0)
		          )
		      )
		  )
		ORDER BY
		    CASE
		        WHEN (highlight_video_id IS NULL OR highlight_video_id = '') AND last_youtube_check IS NULL THEN 0
		        WHEN highlight_video_id IS NULL OR highlight_video_id = '' THEN 1
		        ELSE 2
		    END ASC,
		    last_youtube_check ASC NULLS FIRST,
		    utc_date DESC
		LIMIT $1`

	rows, err := r.pool.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("query pending highlights: %w", err)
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
			return nil, fmt.Errorf("scan pending match: %w", err)
		}
		if regStr != nil && *regStr != "" {
			var reg domain.RegionInfo
			if err := json.Unmarshal([]byte(*regStr), &reg); err == nil {
				m.RegionInfo = &reg
			}
		}
		if backupRegStr != nil && *backupRegStr != "" {
			var bReg domain.RegionInfo
			if err := json.Unmarshal([]byte(*backupRegStr), &bReg); err == nil {
				m.BackupRegionInfo = &bReg
			}
		}
		matches = append(matches, m)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate pending highlights: %w", err)
	}
	return matches, nil
}

// UpdateMatchHighlight updates the linked YouTube highlight video ID for a match.
func (r *Repository) UpdateMatchHighlight(ctx context.Context, matchID int64, videoID string, reg *domain.RegionInfo, videoMeta ...domain.VideoMetadata) error {
	var regJSON []byte
	if reg != nil {
		regJSON, _ = json.Marshal(reg)
	}
	var vidsJSON []byte
	if len(videoMeta) > 0 && videoMeta[0].VideoID != "" {
		vidsJSON, _ = json.Marshal([]domain.VideoMetadata{videoMeta[0]})
	}
	clearBackup := reg != nil && reg.Embeddable != nil && *reg.Embeddable && domain.CalculateWorldwideWatchability(reg) >= 99.9
	query := `
		UPDATE matches
		SET highlight_video_id = $1,
		    last_youtube_check = NOW(),
		    youtube_region_info = $2::jsonb,
		    highlight_videos = CASE WHEN $3::jsonb IS NOT NULL THEN $3::jsonb ELSE highlight_videos END,
		    backup_highlight_video_id = CASE WHEN $5 THEN NULL ELSE backup_highlight_video_id END,
		    backup_youtube_region_info = CASE WHEN $5 THEN NULL ELSE backup_youtube_region_info END,
		    updated_at = NOW()
		WHERE id = $4`
	_, err := r.pool.Exec(ctx, query, videoID, regJSON, vidsJSON, matchID, clearBackup)
	if err != nil {
		return fmt.Errorf("update highlight for match %d: %w", matchID, err)
	}
	return nil
}

// UpdateMatchBackupHighlight persists a complementary regional backup highlight alongside primary.
func (r *Repository) UpdateMatchBackupHighlight(
	ctx context.Context,
	matchID int64,
	backupVideoID string,
	backupReg *domain.RegionInfo,
	backupMeta domain.VideoMetadata,
) error {
	var regJSON, metaJSON []byte
	if backupReg != nil {
		regJSON, _ = json.Marshal(backupReg)
	}
	if backupMeta.VideoID != "" {
		metaJSON, _ = json.Marshal(backupMeta)
	}
	query := `
		UPDATE matches
		SET backup_highlight_video_id = COALESCE(NULLIF(backup_highlight_video_id, ''), $1),
		    backup_youtube_region_info = COALESCE(backup_youtube_region_info, $2::jsonb),
		    highlight_videos = CASE
		        WHEN $3::jsonb IS NULL THEN highlight_videos
		        WHEN jsonb_typeof(highlight_videos) != 'array' THEN jsonb_build_array($3::jsonb)
		        WHEN EXISTS (
		            SELECT 1 FROM jsonb_array_elements(highlight_videos) el
		            WHERE el->>'video_id' = ($3::jsonb)->>'video_id'
		        ) THEN highlight_videos
		        WHEN jsonb_array_length(highlight_videos) >= 6 THEN highlight_videos
		        ELSE highlight_videos || jsonb_build_array($3::jsonb)
		    END,
		    updated_at = NOW()
		WHERE id = $4`
	_, err := r.pool.Exec(ctx, query, backupVideoID, regJSON, metaJSON, matchID)
	if err != nil {
		return fmt.Errorf("update backup highlight for match %d: %w", matchID, err)
	}
	return nil
}

// UpdateMatchCheck records an ongoing sweep check without changing the linked video.
func (r *Repository) UpdateMatchCheck(ctx context.Context, matchID int64, reg *domain.RegionInfo) error {
	var regJSON []byte
	if reg != nil {
		regJSON, _ = json.Marshal(reg)
	}
	query := `
		UPDATE matches
		SET last_youtube_check = NOW(),
		    youtube_region_info = COALESCE($1::jsonb, youtube_region_info),
		    updated_at = NOW()
		WHERE id = $2`
	_, err := r.pool.Exec(ctx, query, regJSON, matchID)
	if err != nil {
		return fmt.Errorf("update check for match %d: %w", matchID, err)
	}
	return nil
}

// MarkMatchUnavailable marks a match as terminal when official highlights are unavailable.
func (r *Repository) MarkMatchUnavailable(ctx context.Context, matchID int64, reason string, reg *domain.RegionInfo) error {
	if reg == nil {
		reg = &domain.RegionInfo{}
	}
	reg.Terminal = true
	reg.Status = "UNAVAILABLE"
	reg.Reason = reason
	regJSON, _ := json.Marshal(reg)

	query := `
		UPDATE matches
		SET last_youtube_check = NOW(),
		    youtube_region_info = $1::jsonb,
		    updated_at = NOW()
		WHERE id = $2`
	_, err := r.pool.Exec(ctx, query, regJSON, matchID)
	if err != nil {
		return fmt.Errorf("mark unavailable for match %d: %w", matchID, err)
	}
	return nil
}

// LinkedVideoRow holds lightweight primary/backup IDs for daily dead-video health checks.
type LinkedVideoRow struct {
	MatchID        int64
	PrimaryVideoID string
	BackupVideoID  string
}

// GetActiveLinkedVideos returns all season >= 2026 finished matches with a linked primary video.
func (r *Repository) GetActiveLinkedVideos(ctx context.Context) ([]LinkedVideoRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, COALESCE(highlight_video_id, ''), COALESCE(backup_highlight_video_id, '')
		FROM matches
		WHERE season >= 2026
		  AND status = 'FINISHED'
		  AND highlight_video_id IS NOT NULL
		  AND highlight_video_id != ''
		ORDER BY utc_date DESC`)
	if err != nil {
		return nil, fmt.Errorf("query active linked videos: %w", err)
	}
	defer rows.Close()
	var out []LinkedVideoRow
	for rows.Next() {
		var row LinkedVideoRow
		if rows.Scan(&row.MatchID, &row.PrimaryVideoID, &row.BackupVideoID) == nil {
			out = append(out, row)
		}
	}
	return out, nil
}

// ClearDeadMatchVideos clears deleted/taken-down YouTube video IDs on season >= 2026 matches.
func (r *Repository) ClearDeadMatchVideos(ctx context.Context, matchID int64, clearPrimary, clearBackup bool) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE matches
		SET highlight_video_id = CASE WHEN $2 THEN NULL ELSE highlight_video_id END,
		    youtube_region_info = CASE WHEN $2 THEN NULL ELSE youtube_region_info END,
		    last_youtube_check = CASE WHEN $2 THEN NULL ELSE last_youtube_check END,
		    backup_highlight_video_id = CASE WHEN $3 THEN NULL ELSE backup_highlight_video_id END,
		    backup_youtube_region_info = CASE WHEN $3 THEN NULL ELSE backup_youtube_region_info END,
		    highlight_videos = CASE WHEN $2 THEN '[]'::jsonb ELSE highlight_videos END,
		    updated_at = NOW()
		WHERE id = $1`,
		matchID, clearPrimary, clearBackup,
	)
	return err
}
