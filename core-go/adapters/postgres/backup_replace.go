package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ReplaceMatchBackupHighlight swaps the backup column (and its highlight_videos entry) for a better one.
// Active season only; archive rows are never touched.
func (r *Repository) ReplaceMatchBackupHighlight(
	ctx context.Context,
	matchID int64,
	backupVideoID string,
	backupReg *domain.RegionInfo,
	backupMeta domain.VideoMetadata,
) error {
	regJSON, _ := json.Marshal(backupReg)
	metaJSON, _ := json.Marshal(backupMeta)
	_, err := r.pool.Exec(ctx, `
		UPDATE matches
		SET backup_highlight_video_id = $1::text,
		    backup_youtube_region_info = $2::jsonb,
		    highlight_videos = COALESCE((
		        SELECT jsonb_agg(e) FROM jsonb_array_elements(
		            CASE WHEN jsonb_typeof(highlight_videos) = 'array' THEN highlight_videos ELSE '[]'::jsonb END) e
		        WHERE e->>'role' IS DISTINCT FROM 'BACKUP'
		          AND e->>'video_id' IS DISTINCT FROM $1::text
		          AND e->>'video_id' IS DISTINCT FROM backup_highlight_video_id
		    ), '[]'::jsonb) || jsonb_build_array($3::jsonb),
		    updated_at = NOW()
		WHERE id = $4 AND season >= public.active_season()`, backupVideoID, regJSON, metaJSON, matchID)
	if err != nil {
		return fmt.Errorf("replace backup highlight for match %d: %w", matchID, err)
	}
	return nil
}
