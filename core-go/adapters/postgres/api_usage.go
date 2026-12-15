package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5"
)

type usageAggKey struct {
	keyID string
	date  string
}

type usageAggVal struct{ total, err4xx, rl int }

// aggregateUsage rolls request events up into per-key, per-UTC-day counters.
func aggregateUsage(events []domain.APIUsageEvent) map[usageAggKey]*usageAggVal {
	aggs := make(map[usageAggKey]*usageAggVal)
	for _, ev := range events {
		ak := usageAggKey{keyID: ev.KeyID, date: ev.CreatedAt.UTC().Format("2006-01-02")}
		a := aggs[ak]
		if a == nil {
			a = &usageAggVal{}
			aggs[ak] = a
		}
		a.total++
		if ev.StatusCode == 429 {
			a.rl++
		} else if ev.StatusCode >= 400 && ev.StatusCode < 500 {
			a.err4xx++
		}
	}
	return aggs
}

// FlushAPIUsage persists batched request logs and increments daily counters atomically.
func (r *Repository) FlushAPIUsage(ctx context.Context, events []domain.APIUsageEvent) error {
	if len(events) == 0 {
		return nil
	}
	batch := &pgx.Batch{}
	for _, ev := range events {
		batch.Queue(`
			INSERT INTO public.api_usage_logs (key_id, client_ip, ip_prefix, user_agent, method, path, status_code, latency_ms, created_at)
			VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9)`,
			ev.KeyID, ev.ClientIP, ev.IPPrefix, ev.UserAgent, ev.Method, ev.Path, ev.StatusCode, ev.LatencyMs, ev.CreatedAt,
		)
	}
	for ak, a := range aggregateUsage(events) {
		batch.Queue(`
			INSERT INTO public.api_usage_daily (key_id, usage_date, request_count, error_4xx_count, rate_limited_count)
			VALUES ($1::uuid, $2::date, $3, $4, $5)
			ON CONFLICT (key_id, usage_date) DO UPDATE SET
				request_count = api_usage_daily.request_count + EXCLUDED.request_count,
				error_4xx_count = api_usage_daily.error_4xx_count + EXCLUDED.error_4xx_count,
				rate_limited_count = api_usage_daily.rate_limited_count + EXCLUDED.rate_limited_count`,
			ak.keyID, ak.date, a.total, a.err4xx, a.rl,
		)
		batch.Queue(`UPDATE public.api_keys SET last_used_at = NOW() WHERE id = $1::uuid`, ak.keyID)
	}
	return r.execBatch(ctx, batch, "flush api usage batch")
}

// execBatch sends a batch and fails on the first statement error.
func (r *Repository) execBatch(ctx context.Context, batch *pgx.Batch, label string) error {
	br := r.pool.SendBatch(ctx, batch)
	defer func() { _ = br.Close() }()
	for i := 0; i < batch.Len(); i++ {
		if _, err := br.Exec(); err != nil {
			return fmt.Errorf("%s: %w", label, err)
		}
	}
	return nil
}

// RecordAPIAbuse persists an automated cheat/abuse detection event.
func (r *Repository) RecordAPIAbuse(ctx context.Context, ev domain.APIAbuseEvent) error {
	detJSON, _ := json.Marshal(ev.Details)
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.api_abuse_events (key_id, rule_code, severity, details, action_taken)
		VALUES ($1::uuid, $2, $3, $4::jsonb, $5)`,
		ev.KeyID, ev.RuleCode, ev.Severity, string(detJSON), ev.ActionTaken,
	)
	if err != nil {
		return fmt.Errorf("record api abuse: %w", err)
	}
	return nil
}

// ListAPIAbuseEvents lists recent cheat/abuse events joined with key metadata.
func (r *Repository) ListAPIAbuseEvents(ctx context.Context, limit int) ([]domain.APIAbuseEvent, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	rows, err := r.pool.Query(ctx, `
		SELECT e.id, e.key_id::text, COALESCE(k.key_prefix, ''), COALESCE(k.owner_name, ''),
		       e.rule_code, e.severity, e.details, e.action_taken, e.created_at, e.resolved_at
		FROM public.api_abuse_events e
		LEFT JOIN public.api_keys k ON k.id = e.key_id
		ORDER BY e.created_at DESC
		LIMIT $1`, limit)
	if err != nil {
		return nil, fmt.Errorf("list api abuse events: %w", err)
	}
	defer rows.Close()
	out := make([]domain.APIAbuseEvent, 0)
	for rows.Next() {
		var ev domain.APIAbuseEvent
		var detRaw []byte
		if err := rows.Scan(&ev.ID, &ev.KeyID, &ev.KeyPrefix, &ev.OwnerName, &ev.RuleCode, &ev.Severity, &detRaw, &ev.ActionTaken, &ev.CreatedAt, &ev.ResolvedAt); err != nil {
			return nil, fmt.Errorf("scan api abuse event: %w", err)
		}
		_ = json.Unmarshal(detRaw, &ev.Details)
		out = append(out, ev)
	}
	return out, rows.Err()
}

// GetAPIKeyDailyUsage returns recent daily usage metrics for a key.
func (r *Repository) GetAPIKeyDailyUsage(ctx context.Context, keyID string, days int) ([]map[string]any, error) {
	if days <= 0 || days > 30 {
		days = 7
	}
	rows, err := r.pool.Query(ctx, `
		SELECT usage_date::text, request_count, error_4xx_count, rate_limited_count
		FROM public.api_usage_daily
		WHERE key_id = $1::uuid AND usage_date >= (NOW() AT TIME ZONE 'UTC')::date - ($2 * INTERVAL '1 day')
		ORDER BY usage_date DESC`, keyID, days)
	if err != nil {
		return nil, fmt.Errorf("query api key daily usage: %w", err)
	}
	defer rows.Close()
	out := make([]map[string]any, 0)
	for rows.Next() {
		var d string
		var reqs, err4, rl int
		if err := rows.Scan(&d, &reqs, &err4, &rl); err != nil {
			return nil, fmt.Errorf("scan daily usage: %w", err)
		}
		out = append(out, map[string]any{
			"date": d, "requests": reqs, "errors_4xx": err4, "rate_limited_count": rl,
		})
	}
	return out, rows.Err()
}
