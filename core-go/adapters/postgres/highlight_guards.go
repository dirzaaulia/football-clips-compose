package postgres

import (
	"context"
	"fmt"
)

// IsVideoLinkedToOtherMatch reports whether videoID is already linked as PRIMARY or BACKUP
// on any match other than matchID (enforces the 1 video_id = 1 match invariant).
func (r *Repository) IsVideoLinkedToOtherMatch(ctx context.Context, videoID string, matchID int64) (bool, error) {
	if videoID == "" {
		return false, nil
	}
	var exists bool
	err := r.pool.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM matches
			WHERE id <> $2
			  AND (highlight_video_id = $1 OR backup_highlight_video_id = $1)
		)`, videoID, matchID).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("check duplicate video %s: %w", videoID, err)
	}
	return exists, nil
}
