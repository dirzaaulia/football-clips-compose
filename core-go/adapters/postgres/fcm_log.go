package postgres

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// LogFCMDispatch records one topic push attempt in fcm_dispatch_log.
func (r *Repository) LogFCMDispatch(ctx context.Context, d domain.FCMDispatch) error {
	var matchID any
	if d.MatchID > 0 {
		matchID = d.MatchID
	}
	var clubID any
	if d.ClubID > 0 {
		clubID = d.ClubID
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO fcm_dispatch_log
			(event_type, topic, title, body, match_id, club_id, http_status, ok, error)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NULLIF($9, ''))`,
		d.EventType, d.Topic, d.Title, d.Body, matchID, clubID, d.HTTPStatus, d.OK, d.Error,
	)
	if err != nil {
		return fmt.Errorf("insert fcm_dispatch_log: %w", err)
	}
	return nil
}

// PruneFCMDispatchLog removes dispatch rows older than the retention window.
func (r *Repository) PruneFCMDispatchLog(ctx context.Context, days int) (int64, error) {
	tag, err := r.pool.Exec(ctx,
		`DELETE FROM fcm_dispatch_log WHERE created_at < NOW() - make_interval(days => $1)`, days)
	if err != nil {
		return 0, fmt.Errorf("prune fcm_dispatch_log: %w", err)
	}
	return tag.RowsAffected(), nil
}

// UpsertFCMDelivery stores daily FCM Data API aggregates.
func (r *Repository) UpsertFCMDelivery(ctx context.Context, days []domain.FCMDeliveryDay) error {
	for _, d := range days {
		_, err := r.pool.Exec(ctx, `
			INSERT INTO fcm_delivery_daily (day, app_id, accepted, delivered_pct, delayed_pct, dropped_pct, fetched_at)
			VALUES ($1, $2, $3, $4, $5, $6, NOW())
			ON CONFLICT (day, app_id) DO UPDATE SET
				accepted = EXCLUDED.accepted,
				delivered_pct = EXCLUDED.delivered_pct,
				delayed_pct = EXCLUDED.delayed_pct,
				dropped_pct = EXCLUDED.dropped_pct,
				fetched_at = NOW()`,
			d.Day, d.AppID, d.Accepted, d.DeliveredPct, d.DelayedPct, d.DroppedPct,
		)
		if err != nil {
			return fmt.Errorf("upsert fcm_delivery_daily: %w", err)
		}
	}
	return nil
}

// WasDispatched reports whether an identical push was already delivered successfully in the last 24h.
func (r *Repository) WasDispatched(ctx context.Context, topic, eventType string, matchID int64, body string) (bool, error) {
	var exists bool
	err := r.pool.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM fcm_dispatch_log
			WHERE ok AND topic = $1 AND event_type = $2 AND body = $4
			  AND match_id IS NOT DISTINCT FROM NULLIF($3::bigint, 0)
			  AND created_at > NOW() - INTERVAL '24 hours'
		)`, topic, eventType, matchID, body).Scan(&exists)
	if err != nil {
		return false, fmt.Errorf("check fcm dispatch dedup: %w", err)
	}
	return exists, nil
}
