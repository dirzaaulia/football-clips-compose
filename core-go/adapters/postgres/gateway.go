package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var _ ports.GatewayRepository = (*Repository)(nil)

// Ping checks database connectivity for readiness probes.
func (r *Repository) Ping(ctx context.Context) error {
	if r == nil || r.pool == nil {
		return errors.New("postgres pool not initialized")
	}
	return r.pool.Ping(ctx)
}

// PoolStats returns connection pool saturation gauges for /metrics.
func (r *Repository) PoolStats() ports.PoolMetrics {
	if r == nil || r.pool == nil {
		return ports.PoolMetrics{}
	}
	stat := r.pool.Stat()
	return ports.PoolMetrics{
		TotalConns:   stat.TotalConns(),
		IdleConns:    stat.IdleConns(),
		AcquiredConn: stat.AcquiredConns(),
		MaxConns:     stat.MaxConns(),
	}
}

// ClaimWebhookEvent inserts a webhook idempotency key; returns true if already processed.
func (r *Repository) ClaimWebhookEvent(ctx context.Context, eventID, eventType, appUserID string) (bool, error) {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.processed_webhook_events (event_id, event_type, app_user_id)
		VALUES ($1, $2, $3)`,
		eventID, eventType, appUserID,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return true, nil
		}
		return false, fmt.Errorf("claim webhook event: %w", err)
	}
	return false, nil
}

// ProcessRevenueCatEventTx atomically claims the webhook event and applies monotonic premium updates.
func (r *Repository) ProcessRevenueCatEventTx(
	ctx context.Context,
	eventID, eventType, appUserID string,
	eventTSMs int64,
	isPremium, shouldUpdate bool,
) (bool, error) {
	tx, err := r.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return false, fmt.Errorf("begin webhook tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	tag, err := tx.Exec(ctx, `
		INSERT INTO public.processed_webhook_events (event_id, event_type, app_user_id)
		VALUES ($1, $2, $3)
		ON CONFLICT (event_id) DO NOTHING`,
		eventID, eventType, appUserID,
	)
	if err != nil {
		return false, fmt.Errorf("claim webhook in tx: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return true, nil
	}
	if shouldUpdate {
		if _, err := tx.Exec(ctx, `
			INSERT INTO public.profiles (id, is_premium, premium_updated_event_ts_ms, created_at, updated_at)
			VALUES ($1, $2, $3, NOW(), NOW())
			ON CONFLICT (id) DO UPDATE SET
				is_premium = CASE
					WHEN EXCLUDED.premium_updated_event_ts_ms = 0
					  OR EXCLUDED.premium_updated_event_ts_ms >= public.profiles.premium_updated_event_ts_ms
					THEN EXCLUDED.is_premium
					ELSE public.profiles.is_premium
				END,
				premium_updated_event_ts_ms = GREATEST(public.profiles.premium_updated_event_ts_ms, EXCLUDED.premium_updated_event_ts_ms),
				updated_at = NOW()`,
			appUserID, isPremium, eventTSMs,
		); err != nil {
			return false, fmt.Errorf("upsert profile in tx: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return false, fmt.Errorf("commit webhook tx: %w", err)
	}
	return false, nil
}

// UpsertProfilePremium sets authoritative premium entitlement on profiles.
func (r *Repository) UpsertProfilePremium(ctx context.Context, userID string, isPremium bool) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.profiles (id, is_premium, created_at, updated_at)
		VALUES ($1, $2, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE SET
			is_premium = EXCLUDED.is_premium,
			updated_at = NOW()`,
		userID, isPremium,
	)
	if err != nil {
		return fmt.Errorf("upsert profile premium: %w", err)
	}
	return nil
}

// UpsertGoogleProfile syncs verified Google profile metadata without allowing client is_premium elevation.
func (r *Repository) UpsertGoogleProfile(ctx context.Context, p domain.ProfileRecord) (*domain.ProfileRecord, error) {
	row := r.pool.QueryRow(ctx, `
		INSERT INTO public.profiles (id, email, display_name, avatar_url, is_premium, created_at, updated_at)
		VALUES ($1, $2, $3, $4, FALSE, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE SET
			email = COALESCE(NULLIF(EXCLUDED.email, ''), profiles.email),
			display_name = COALESCE(NULLIF(EXCLUDED.display_name, ''), profiles.display_name),
			avatar_url = COALESCE(NULLIF(EXCLUDED.avatar_url, ''), profiles.avatar_url),
			updated_at = NOW()
		RETURNING id, COALESCE(email, ''), COALESCE(display_name, ''), COALESCE(avatar_url, ''), is_premium`,
		p.ID, p.Email, p.DisplayName, p.AvatarURL,
	)
	var out domain.ProfileRecord
	if err := row.Scan(&out.ID, &out.Email, &out.DisplayName, &out.AvatarURL, &out.IsPremium); err != nil {
		return nil, fmt.Errorf("upsert google profile: %w", err)
	}
	return &out, nil
}

// GetProfileByID fetches a user's profile and authoritative premium state.
func (r *Repository) GetProfileByID(ctx context.Context, userID string) (*domain.ProfileRecord, error) {
	row := r.pool.QueryRow(ctx, `
		SELECT id, COALESCE(email, ''), COALESCE(display_name, ''), COALESCE(avatar_url, ''), is_premium
		FROM public.profiles
		WHERE id = $1`, userID,
	)
	var out domain.ProfileRecord
	err := row.Scan(&out.ID, &out.Email, &out.DisplayName, &out.AvatarURL, &out.IsPremium)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get profile: %w", err)
	}
	return &out, nil
}
