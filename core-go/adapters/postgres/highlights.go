package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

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
		    highlight_videos = CASE
		        WHEN $3::jsonb IS NULL THEN highlight_videos
		        WHEN $5 OR jsonb_typeof(highlight_videos) IS DISTINCT FROM 'array' THEN $3::jsonb
		        ELSE $3::jsonb || COALESCE((SELECT jsonb_agg(e) FROM jsonb_array_elements(highlight_videos) e
		            WHERE e->>'video_id' = backup_highlight_video_id AND e->>'video_id' <> $1), '[]'::jsonb)
		    END,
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

// GetActiveLinkedVideos returns all season >= public.active_season() finished matches with a linked primary video.
func (r *Repository) GetActiveLinkedVideos(ctx context.Context) ([]LinkedVideoRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, COALESCE(highlight_video_id, ''), COALESCE(backup_highlight_video_id, '')
		FROM matches
		WHERE season >= public.active_season()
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
		if err := rows.Scan(&row.MatchID, &row.PrimaryVideoID, &row.BackupVideoID); err != nil {
			return nil, fmt.Errorf("scan active linked video: %w", err)
		}
		out = append(out, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate active linked videos: %w", err)
	}
	return out, nil
}

// GetRecentLinkedVideos returns active-season finished matches since the cutoff with a linked primary video.
func (r *Repository) GetRecentLinkedVideos(ctx context.Context, since time.Time) ([]LinkedVideoRow, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, COALESCE(highlight_video_id, ''), COALESCE(backup_highlight_video_id, '')
		FROM matches
		WHERE season >= public.active_season()
		  AND status = 'FINISHED'
		  AND utc_date >= $1
		  AND highlight_video_id IS NOT NULL
		  AND highlight_video_id != ''
		ORDER BY utc_date DESC`, since)
	if err != nil {
		return nil, fmt.Errorf("query recent linked videos: %w", err)
	}
	defer rows.Close()
	var out []LinkedVideoRow
	for rows.Next() {
		var row LinkedVideoRow
		if err := rows.Scan(&row.MatchID, &row.PrimaryVideoID, &row.BackupVideoID); err != nil {
			return nil, fmt.Errorf("scan recent linked video: %w", err)
		}
		out = append(out, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate recent linked videos: %w", err)
	}
	return out, nil
}

// ClearDeadMatchVideos clears deleted/taken-down YouTube video IDs on season >= public.active_season() matches
// and removes the unlinked video IDs from match_videos without wiping official_videos globally.
func (r *Repository) ClearDeadMatchVideos(ctx context.Context, matchID int64, clearPrimary, clearBackup bool) error {
	_, err := r.pool.Exec(ctx, `
		WITH dead_ids AS (
			SELECT v AS video_id FROM matches,
			LATERAL (VALUES
				(CASE WHEN $2 THEN highlight_video_id ELSE NULL END),
				(CASE WHEN $3 THEN backup_highlight_video_id ELSE NULL END)
			) AS t(v)
			WHERE id = $1 AND season >= public.active_season() AND v IS NOT NULL AND v != ''
		),
		del_mv AS (
			DELETE FROM match_videos
			WHERE match_id = $1 AND video_id IN (SELECT video_id FROM dead_ids)
		)
		UPDATE matches
		SET highlight_video_id = CASE WHEN $2 THEN NULL ELSE highlight_video_id END,
		    youtube_region_info = CASE WHEN $2 THEN NULL ELSE youtube_region_info END,
		    last_youtube_check = CASE WHEN $2 THEN NULL ELSE last_youtube_check END,
		    backup_highlight_video_id = CASE WHEN $3 THEN NULL ELSE backup_highlight_video_id END,
		    backup_youtube_region_info = CASE WHEN $3 THEN NULL ELSE backup_youtube_region_info END,
		    highlight_videos = CASE
		        WHEN jsonb_typeof(highlight_videos) = 'array' THEN COALESCE((
		            SELECT jsonb_agg(e) FROM jsonb_array_elements(highlight_videos) e
		            WHERE e->>'video_id' NOT IN (SELECT video_id FROM dead_ids)
		        ), '[]'::jsonb)
		        ELSE highlight_videos END,
		    updated_at = NOW()
		WHERE id = $1 AND season >= public.active_season()`,
		matchID, clearPrimary, clearBackup,
	)
	return err
}

// AddAlternateHighlights appends alternate videos to highlight_videos (never primary or backup), skipping
// duplicates and keeping at most domain.MaxCoverageSet entries.
func (r *Repository) AddAlternateHighlights(ctx context.Context, matchID int64, alts []domain.VideoMetadata) error {
	payload, err := json.Marshal(alts)
	if err != nil {
		return fmt.Errorf("encode alternates: %w", err)
	}
	_, err = r.pool.Exec(ctx, `
		UPDATE matches m
		SET highlight_videos = (
		    SELECT COALESCE(jsonb_agg(e ORDER BY ord), '[]'::jsonb) FROM (
		        SELECT e, ord FROM jsonb_array_elements(
		            CASE WHEN jsonb_typeof(m.highlight_videos) = 'array' THEN m.highlight_videos ELSE '[]'::jsonb END
		        ) WITH ORDINALITY AS t(e, ord)
		        UNION ALL
		        SELECT n.e, 1000 + n.ord FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS n(e, ord)
		        WHERE NOT EXISTS (
		            SELECT 1 FROM jsonb_array_elements(
		                CASE WHEN jsonb_typeof(m.highlight_videos) = 'array' THEN m.highlight_videos ELSE '[]'::jsonb END
		            ) o WHERE o->>'video_id' = n.e->>'video_id'
		        )
		        ORDER BY ord LIMIT $3
		    ) x),
		    updated_at = NOW()
		WHERE m.id = $1 AND m.season >= public.active_season()`, matchID, payload, domain.MaxCoverageSet)
	if err != nil {
		return fmt.Errorf("add alternates for match %d: %w", matchID, err)
	}
	return nil
}
