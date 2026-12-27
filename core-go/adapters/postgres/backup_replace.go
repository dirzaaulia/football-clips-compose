package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ReplaceMatchBackupHighlight swaps the backup column for a better video while demoting the previous backup
// entry in highlight_videos to ALTERNATE (capped at domain.MaxCoverageSet) so regional coverage is preserved.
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
		    highlight_videos = (
		        SELECT COALESCE(jsonb_agg(e ORDER BY ord), '[]'::jsonb) FROM (
		            SELECT e, ord FROM (
		                SELECT CASE WHEN e->>'role' = 'BACKUP'
		                            THEN jsonb_set(e, '{role}', '"ALTERNATE"')
		                            ELSE e END AS e, ord
		                FROM jsonb_array_elements(
		                    CASE WHEN jsonb_typeof(highlight_videos) = 'array' THEN highlight_videos ELSE '[]'::jsonb END
		                ) WITH ORDINALITY AS t(e, ord)
		                WHERE e->>'video_id' IS DISTINCT FROM $1::text
		                UNION ALL
		                SELECT $3::jsonb, 1
		            ) combined
		            ORDER BY CASE e->>'role' WHEN 'PRIMARY' THEN 0 WHEN 'BACKUP' THEN 1 ELSE 2 END, ord
		            LIMIT $5
		        ) capped
		    ),
		    updated_at = NOW()
		WHERE id = $4 AND season >= public.active_season()`, backupVideoID, regJSON, metaJSON, matchID, domain.MaxCoverageSet)
	if err != nil {
		return fmt.Errorf("replace backup highlight for match %d: %w", matchID, err)
	}
	return nil
}
