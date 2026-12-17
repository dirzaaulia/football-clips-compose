package postgres

import (
	"context"
	"fmt"
)

// ActiveChannelTitles returns every channel still in use with the title it was verified under.
func (r *Repository) ActiveChannelTitles(ctx context.Context) (map[string]string, error) {
	rows, err := r.pool.Query(ctx, `SELECT channel_id, COALESCE(title, '') FROM official_channels WHERE status = 'active'`)
	if err != nil {
		return nil, fmt.Errorf("query active channels: %w", err)
	}
	defer rows.Close()
	out := map[string]string{}
	for rows.Next() {
		var id, title string
		if err := rows.Scan(&id, &title); err != nil {
			return nil, fmt.Errorf("scan channel: %w", err)
		}
		out[id] = title
	}
	return out, rows.Err()
}

// SaveChannelCheck records today's verification: a channel that no longer exists is taken out of use.
func (r *Repository) SaveChannelCheck(ctx context.Context, channelID, title string, exists bool) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE official_channels
		SET title = CASE WHEN $3 THEN $2 ELSE title END,
		    status = CASE WHEN $3 THEN status ELSE 'rejected' END,
		    note = CASE WHEN $3 THEN note ELSE 'channel no longer exists' END,
		    verified_at = NOW()
		WHERE channel_id = $1`, channelID, title, exists)
	if err != nil {
		return fmt.Errorf("save channel check %s: %w", channelID, err)
	}
	return nil
}
