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
	case "profiles":
		return `SELECT row_to_json(t) FROM (SELECT id, is_premium, updated_at FROM public.profiles ORDER BY updated_at DESC LIMIT $1) t`, true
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

// GetAdminTelemetrySnapshot returns telemetry_state, recent events, and SQL-aggregated 2026/2025 coverage counts in one query.
func (r *Repository) GetAdminTelemetrySnapshot(ctx context.Context) (json.RawMessage, error) {
	var raw json.RawMessage
	query := `
		SELECT json_build_object(
			'telemetry_state', COALESCE((SELECT row_to_json(t) FROM (SELECT key, payload, updated_at FROM public.telemetry_state WHERE key = 'telemetry' LIMIT 1) t), '{}'::json),
			'waterfall_events', COALESCE((SELECT json_agg(w) FROM (SELECT id, timestamp, level, subsystem, action, message, metadata FROM public.worker_events WHERE action = 'WATERFALL_TRACE' ORDER BY timestamp DESC LIMIT 50) w), '[]'::json),
			'pipeline_events', COALESCE((SELECT json_agg(e) FROM (SELECT id, timestamp, level, subsystem, action, message, metadata FROM public.worker_events WHERE action IS DISTINCT FROM 'WATERFALL_TRACE' ORDER BY timestamp DESC LIMIT 120) e), '[]'::json),
			'coverage_2026', (
				SELECT json_build_object(
					'total', COUNT(*)::int,
					'linked', COUNT(*) FILTER (WHERE highlight_video_id IS NOT NULL AND highlight_video_id != '')::int,
					'ww100', COUNT(*) FILTER (WHERE highlight_video_id IS NOT NULL AND highlight_video_id != '' AND COALESCE((youtube_region_info->>'watchability_pct')::float, 100.0) >= 99.9)::int,
					'embed_false', COUNT(*) FILTER (WHERE highlight_video_id IS NOT NULL AND highlight_video_id != '' AND COALESCE((youtube_region_info->>'embeddable')::boolean, true) = false)::int
				)
				FROM public.matches
				WHERE season >= public.active_season() AND status = 'FINISHED'
			),
			'coverage_2025', (
				SELECT json_build_object(
					'total', COUNT(*)::int,
					'linked', COUNT(*) FILTER (WHERE highlight_video_id IS NOT NULL AND highlight_video_id != '')::int
				)
				FROM public.matches
				WHERE season < public.active_season() AND status = 'FINISHED'
			)
		)::jsonb`
	if err := r.pool.QueryRow(ctx, query).Scan(&raw); err != nil {
		return nil, fmt.Errorf("admin telemetry snapshot: %w", err)
	}
	return raw, nil
}

// GetMatchPlayback resolves the best playable highlight video for a country via PostgreSQL.
func (r *Repository) GetMatchPlayback(ctx context.Context, matchID int64, country string) (json.RawMessage, error) {
	var raw json.RawMessage
	if err := r.pool.QueryRow(ctx, `SELECT public.resolve_match_playback($1, $2)`, matchID, country).Scan(&raw); err != nil {
		return nil, fmt.Errorf("resolve match playback %d: %w", matchID, err)
	}
	return raw, nil
}
