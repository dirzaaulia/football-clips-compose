package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// InsertHighlightReport records a validated user highlight correction report with 24h per-device deduplication.
func (r *Repository) InsertHighlightReport(ctx context.Context, rep domain.HighlightReportInput) (int64, error) {
	var id int64
	if dev := strings.TrimSpace(rep.DeviceID); dev != "" {
		err := r.pool.QueryRow(ctx, `
			SELECT id FROM public.highlight_reports
			WHERE match_id = $1 AND reported_video_id = $2 AND device_id = $3
			  AND created_at >= NOW() - INTERVAL '24 hours'
			ORDER BY id DESC LIMIT 1`,
			rep.MatchID, rep.ReportedVideoID, dev,
		).Scan(&id)
		if err == nil && id > 0 {
			return id, nil
		}
	}
	err := r.pool.QueryRow(ctx, `
		INSERT INTO public.highlight_reports (
			match_id, home_team_name, away_team_name, competition_name,
			reported_video_id, reason, note, device_id, status
		) VALUES ($1, NULLIF($2, ''), NULLIF($3, ''), NULLIF($4, ''), $5, $6, NULLIF($7, ''), NULLIF($8, ''), 'pending')
		RETURNING id`,
		rep.MatchID, rep.HomeTeamName, rep.AwayTeamName, rep.CompetitionName,
		rep.ReportedVideoID, rep.Reason, rep.Note, rep.DeviceID,
	).Scan(&id)
	if err != nil {
		return 0, fmt.Errorf("insert highlight report: %w", err)
	}
	return id, nil
}

// UpsertClubFollow registers a device subscription for club push alerts.
func (r *Repository) UpsertClubFollow(ctx context.Context, f domain.ClubFollowInput) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.device_club_follows (device_id, club_id, platform, app_version, fcm_token, updated_at)
		VALUES ($1, $2, $3, NULLIF($4, ''), NULLIF($5, ''), NOW())
		ON CONFLICT (device_id, club_id) DO UPDATE SET
			platform = EXCLUDED.platform,
			app_version = COALESCE(EXCLUDED.app_version, device_club_follows.app_version),
			fcm_token = COALESCE(EXCLUDED.fcm_token, device_club_follows.fcm_token),
			updated_at = NOW()`,
		f.DeviceID, f.ClubID, f.Platform, f.AppVersion, f.FCMToken,
	)
	if err != nil {
		return fmt.Errorf("upsert club follow: %w", err)
	}
	return nil
}

// DeleteClubFollow removes a device subscription for club push alerts.
func (r *Repository) DeleteClubFollow(ctx context.Context, deviceID string, clubID int) error {
	_, err := r.pool.Exec(ctx,
		`DELETE FROM public.device_club_follows WHERE device_id = $1 AND club_id = $2`,
		deviceID, clubID,
	)
	if err != nil {
		return fmt.Errorf("delete club follow: %w", err)
	}
	return nil
}

// InsertAnalyticsEvent records a validated client analytics event.
func (r *Repository) InsertAnalyticsEvent(ctx context.Context, ev domain.AnalyticsEventInput) error {
	payload := ev.Payload
	if len(payload) == 0 {
		payload = []byte("{}")
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.user_analytics_events (event_name, user_id, device_id, platform, payload)
		VALUES ($1, NULLIF($2, ''), NULLIF($3, ''), $4, $5::jsonb)`,
		ev.EventName, ev.UserID, ev.DeviceID, ev.Platform, payload,
	)
	if err != nil {
		return fmt.Errorf("insert analytics event: %w", err)
	}
	return nil
}

// UpsertAppSession updates app_sessions when a device reports session launch telemetry.
func (r *Repository) UpsertAppSession(ctx context.Context, deviceID, platform string, payload []byte) error {
	if strings.TrimSpace(deviceID) == "" {
		return nil
	}
	var meta struct {
		AppVersion  string `json:"app_version"`
		VersionCode int    `json:"version_code"`
	}
	if len(payload) > 0 {
		_ = json.Unmarshal(payload, &meta)
	}
	if meta.AppVersion == "" {
		meta.AppVersion = "unknown"
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.app_sessions (device_id, app_version, version_code, platform, last_active, created_at)
		VALUES ($1, $2, $3, $4, NOW(), NOW())
		ON CONFLICT (device_id) DO UPDATE SET
			app_version = COALESCE(NULLIF(EXCLUDED.app_version, 'unknown'), app_sessions.app_version),
			version_code = CASE WHEN EXCLUDED.version_code > 0 THEN EXCLUDED.version_code ELSE app_sessions.version_code END,
			platform = EXCLUDED.platform,
			last_active = NOW()`,
		deviceID, meta.AppVersion, meta.VersionCode, platform,
	)
	if err != nil {
		return fmt.Errorf("upsert app session: %w", err)
	}
	return nil
}

// InsertAppCrash stores a validated client crash payload.
func (r *Repository) InsertAppCrash(ctx context.Context, c domain.AppCrashInput) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.app_crashes (
			device_id, app_version, version_code, platform,
			error_type, error_message, stack_trace, device_model, os_version
		) VALUES (NULLIF($1, ''), $2, $3, $4, $5, $6, $7, $8, $9)`,
		c.DeviceID, c.AppVersion, c.VersionCode, c.Platform,
		c.ErrorType, c.ErrorMessage, c.StackTrace, c.DeviceModel, c.OSVersion,
	)
	if err != nil {
		return fmt.Errorf("insert app crash: %w", err)
	}
	return nil
}

// OverrideMatchHighlight allows an authenticated admin to override or reset a match highlight video ID.
func (r *Repository) OverrideMatchHighlight(ctx context.Context, matchID int64, videoID string) error {
	trimmed := strings.TrimSpace(videoID)
	var query string
	var args []any
	if trimmed == "" {
		query = `
			UPDATE public.matches
			SET highlight_video_id = NULL,
			    backup_highlight_video_id = NULL,
			    highlight_videos = '[]'::jsonb,
			    last_youtube_check = NULL,
			    youtube_region_info = NULL,
			    backup_youtube_region_info = NULL,
			    updated_at = NOW()
			WHERE id = $1 AND season >= public.active_season()`
		args = []any{matchID}
	} else {
		query = `
			UPDATE public.matches
			SET highlight_video_id = $2,
			    youtube_region_info = NULL,
			    last_youtube_check = NULL,
			    updated_at = NOW()
			WHERE id = $1 AND season >= public.active_season()`
		args = []any{matchID, trimmed}
	}
	tag, err := r.pool.Exec(ctx, query, args...)
	if err != nil {
		return fmt.Errorf("override match highlight: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("match %d not found or protected archive", matchID)
	}
	return nil
}

// ListRecentAnalytics fetches recent analytics events for authenticated Telemetry Ops.
func (r *Repository) ListRecentAnalytics(ctx context.Context, limit int) ([]domain.AnalyticsRow, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	rows, err := r.pool.Query(ctx, `
		SELECT id, event_name, COALESCE(user_id, ''), COALESCE(device_id, ''), platform, created_at
		FROM public.user_analytics_events
		ORDER BY created_at DESC
		LIMIT $1`, limit,
	)
	if err != nil {
		return nil, fmt.Errorf("list recent analytics: %w", err)
	}
	defer rows.Close()

	var out []domain.AnalyticsRow
	for rows.Next() {
		var row domain.AnalyticsRow
		if err := rows.Scan(&row.ID, &row.EventName, &row.UserID, &row.DeviceID, &row.Platform, &row.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan analytics row: %w", err)
		}
		out = append(out, row)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate analytics rows: %w", err)
	}
	return out, nil
}

// ClearTelemetryEvents resets cached events array in telemetry_state and clears worker_events logs.
func (r *Repository) ClearTelemetryEvents(ctx context.Context) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE public.telemetry_state
		SET payload = jsonb_set(COALESCE(payload, '{}'::jsonb), '{events}', '[]'::jsonb),
		    updated_at = NOW()
		WHERE key = 'telemetry'`)
	if err != nil {
		return fmt.Errorf("clear telemetry events: %w", err)
	}
	if _, err := r.pool.Exec(ctx, `DELETE FROM public.worker_events WHERE action = 'WATERFALL_TRACE'`); err != nil {
		return fmt.Errorf("delete waterfall traces: %w", err)
	}
	return nil
}
