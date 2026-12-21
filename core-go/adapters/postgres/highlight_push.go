package postgres

import (
	"context"
	"fmt"
)

// ClaimHighlightPush atomically marks the match as announced. It returns false when the match was already
// announced, is older than the push window, or belongs to the archive.
func (r *Repository) ClaimHighlightPush(ctx context.Context, matchID int64) (bool, error) {
	tag, err := r.pool.Exec(ctx, `
		UPDATE matches SET highlight_notified_at = NOW()
		WHERE id = $1 AND highlight_notified_at IS NULL
		  AND utc_date > NOW() - INTERVAL '48 hours' AND season = public.active_season()`, matchID)
	if err != nil {
		return false, fmt.Errorf("claim highlight push for match %d: %w", matchID, err)
	}
	return tag.RowsAffected() == 1, nil
}

// ReleaseHighlightPush clears highlight_notified_at so a failed FCM dispatch can retry on the next cycle.
func (r *Repository) ReleaseHighlightPush(ctx context.Context, matchID int64) error {
	_, err := r.pool.Exec(ctx, `UPDATE matches SET highlight_notified_at = NULL WHERE id = $1`, matchID)
	if err != nil {
		return fmt.Errorf("release highlight push for match %d: %w", matchID, err)
	}
	return nil
}
