package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
)

var _ ports.APIKeyRepository = (*Repository)(nil)

// LookupAPIKeyByHash resolves a key record by its SHA-256 hash.
func (r *Repository) LookupAPIKeyByHash(ctx context.Context, keyHash string) (*domain.APIKeyRecord, error) {
	const q = `
		SELECT k.id::text, k.key_hash, k.key_prefix, k.owner_name, k.owner_email,
		       k.plan_tier, k.rpm_limit, k.daily_quota, k.status, k.suspend_reason,
		       k.allowed_ips, k.created_at, k.last_used_at, k.expires_at,
		       COALESCE(u.request_count, 0) AS today_requests
		FROM public.api_keys k
		LEFT JOIN public.api_usage_daily u
		  ON u.key_id = k.id AND u.usage_date = (NOW() AT TIME ZONE 'UTC')::date
		WHERE k.key_hash = $1
		LIMIT 1`
	var rec domain.APIKeyRecord
	var allowedRaw []byte
	err := r.pool.QueryRow(ctx, q, keyHash).Scan(
		&rec.ID, &rec.KeyHash, &rec.KeyPrefix, &rec.OwnerName, &rec.OwnerEmail,
		&rec.PlanTier, &rec.RPMLimit, &rec.DailyQuota, &rec.Status, &rec.SuspendReason,
		&allowedRaw, &rec.CreatedAt, &rec.LastUsedAt, &rec.ExpiresAt, &rec.TodayRequests,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("lookup api key: %w", err)
	}
	_ = json.Unmarshal(allowedRaw, &rec.AllowedIPs)
	return &rec, nil
}

// CreateAPIKey inserts a newly hashed commercial API key into PostgreSQL.
func (r *Repository) CreateAPIKey(ctx context.Context, rec domain.APIKeyRecord) (*domain.APIKeyRecord, error) {
	allowedJSON, _ := json.Marshal(rec.AllowedIPs)
	if len(allowedJSON) == 0 {
		allowedJSON = []byte("[]")
	}
	const q = `
		INSERT INTO public.api_keys (
			key_hash, key_prefix, owner_name, owner_email,
			plan_tier, rpm_limit, daily_quota, status, allowed_ips, expires_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE', $8::jsonb, $9)
		RETURNING id::text, created_at`
	if err := r.pool.QueryRow(ctx, q,
		rec.KeyHash, rec.KeyPrefix, rec.OwnerName, rec.OwnerEmail,
		rec.PlanTier, rec.RPMLimit, rec.DailyQuota, string(allowedJSON), rec.ExpiresAt,
	).Scan(&rec.ID, &rec.CreatedAt); err != nil {
		return nil, fmt.Errorf("create api key: %w", err)
	}
	rec.Status = "ACTIVE"
	return &rec, nil
}

// ListAPIKeys returns API keys ordered by creation date with today's usage count.
func (r *Repository) ListAPIKeys(ctx context.Context, limit int) ([]domain.APIKeyRecord, error) {
	if limit <= 0 || limit > 200 {
		limit = 100
	}
	const q = `
		SELECT k.id::text, k.key_prefix, k.owner_name, k.owner_email,
		       k.plan_tier, k.rpm_limit, k.daily_quota, k.status, k.suspend_reason,
		       k.allowed_ips, k.created_at, k.last_used_at, k.expires_at,
		       COALESCE(u.request_count, 0) AS today_requests
		FROM public.api_keys k
		LEFT JOIN public.api_usage_daily u
		  ON u.key_id = k.id AND u.usage_date = (NOW() AT TIME ZONE 'UTC')::date
		ORDER BY k.created_at DESC
		LIMIT $1`
	rows, err := r.pool.Query(ctx, q, limit)
	if err != nil {
		return nil, fmt.Errorf("list api keys: %w", err)
	}
	defer rows.Close()
	out := make([]domain.APIKeyRecord, 0)
	for rows.Next() {
		var rec domain.APIKeyRecord
		var allowedRaw []byte
		if err := rows.Scan(
			&rec.ID, &rec.KeyPrefix, &rec.OwnerName, &rec.OwnerEmail,
			&rec.PlanTier, &rec.RPMLimit, &rec.DailyQuota, &rec.Status, &rec.SuspendReason,
			&allowedRaw, &rec.CreatedAt, &rec.LastUsedAt, &rec.ExpiresAt, &rec.TodayRequests,
		); err != nil {
			return nil, fmt.Errorf("scan api key: %w", err)
		}
		_ = json.Unmarshal(allowedRaw, &rec.AllowedIPs)
		out = append(out, rec)
	}
	return out, rows.Err()
}

// UpdateAPIKeyStatus updates key status (ACTIVE, SUSPENDED, REVOKED) and reason.
func (r *Repository) UpdateAPIKeyStatus(ctx context.Context, keyID, status, reason string) error {
	tag, err := r.pool.Exec(ctx, `
		UPDATE public.api_keys SET status = $2, suspend_reason = $3 WHERE id = $1::uuid`,
		keyID, status, reason,
	)
	if err != nil {
		return fmt.Errorf("update api key status: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

// DeleteAPIKey permanently deletes an API key by UUID.
func (r *Repository) DeleteAPIKey(ctx context.Context, keyID string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM public.api_keys WHERE id = $1::uuid`, keyID)
	if err != nil {
		return fmt.Errorf("delete api key: %w", err)
	}
	return nil
}
