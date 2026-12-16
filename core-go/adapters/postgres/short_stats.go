package postgres

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ListLiveShortIDs returns YouTube ids of Shorts still inside the 30-day retention window.
func (r *Repository) ListLiveShortIDs(ctx context.Context) ([]string, error) {
	rows, err := r.pool.Query(ctx, `SELECT youtube_video_id FROM public.football_shorts WHERE published_at >= NOW() - INTERVAL '30 days'`)
	if err != nil {
		return nil, fmt.Errorf("list live shorts: %w", err)
	}
	defer rows.Close()
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("scan short id: %w", err)
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

// ApplyShortStats stores live like/view counts; a nil like count (hidden) is stored as NULL.
func (r *Repository) ApplyShortStats(ctx context.Context, videoID string, st domain.ShortStats) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE public.football_shorts SET like_count = $2, view_count = $3, stats_updated_at = NOW()
		WHERE youtube_video_id = $1`, videoID, st.Likes, st.Views)
	if err != nil {
		return fmt.Errorf("apply short stats %s: %w", videoID, err)
	}
	return nil
}

// DeleteShortsByVideoID removes Shorts YouTube no longer serves publicly (hard gate for Shorts).
func (r *Repository) DeleteShortsByVideoID(ctx context.Context, ids []string) (int64, error) {
	if len(ids) == 0 {
		return 0, nil
	}
	tag, err := r.pool.Exec(ctx, `DELETE FROM public.football_shorts WHERE youtube_video_id = ANY($1)`, ids)
	if err != nil {
		return 0, fmt.Errorf("delete unavailable shorts: %w", err)
	}
	return tag.RowsAffected(), nil
}
