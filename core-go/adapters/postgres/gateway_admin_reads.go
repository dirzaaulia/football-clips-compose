package postgres

import (
	"context"
	"encoding/json"
	"fmt"
)

func adminTableQuery(table string) (string, bool) {
	switch table {
	case "telemetry_state":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.telemetry_state ORDER BY updated_at DESC LIMIT $1) t`, true
	case "worker_events":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.worker_events ORDER BY timestamp DESC LIMIT $1) t`, true
	case "highlight_taxonomy":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.highlight_taxonomy ORDER BY category ASC LIMIT $1) t`, true
	case "app_crashes":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.app_crashes ORDER BY created_at DESC LIMIT $1) t`, true
	case "app_sessions":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.app_sessions ORDER BY last_active DESC LIMIT $1) t`, true
	case "user_analytics_events":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.user_analytics_events ORDER BY created_at DESC LIMIT $1) t`, true
	case "fcm_dispatch_log":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.fcm_dispatch_log ORDER BY created_at DESC LIMIT $1) t`, true
	case "fcm_delivery_daily":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.fcm_delivery_daily ORDER BY day DESC LIMIT $1) t`, true
	case "device_club_follows":
		return `SELECT row_to_json(t) FROM (SELECT * FROM public.device_club_follows ORDER BY updated_at DESC LIMIT $1) t`, true
	default:
		return "", false
	}
}

// ListAdminTableRows returns recent rows for an allowlisted operational table via hard-coded queries.
func (r *Repository) ListAdminTableRows(ctx context.Context, table string, limit int) ([]json.RawMessage, error) {
	query, ok := adminTableQuery(table)
	if !ok {
		return nil, fmt.Errorf("unsupported admin table %q", table)
	}
	if limit <= 0 || limit > 1000 {
		limit = 200
	}
	rows, err := r.pool.Query(ctx, query, limit)
	if err != nil {
		return nil, fmt.Errorf("list admin table %s: %w", table, err)
	}
	defer rows.Close()

	out := make([]json.RawMessage, 0)
	for rows.Next() {
		var raw json.RawMessage
		if err := rows.Scan(&raw); err != nil {
			return nil, fmt.Errorf("scan admin table %s: %w", table, err)
		}
		out = append(out, raw)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate admin table %s: %w", table, err)
	}
	return out, nil
}
