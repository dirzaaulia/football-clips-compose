package postgres

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// SaveWaterfallTrace records the full diagnostic telemetry into worker_events.
func (r *Repository) SaveWaterfallTrace(ctx context.Context, trace domain.MatchWaterfallTrace) error {
	payload, err := json.Marshal(trace)
	if err != nil {
		return fmt.Errorf("marshal waterfall trace: %w", err)
	}
	msg := fmt.Sprintf("[HIGHLIGHT_TRACE] %s vs %s: %s (%d candidates)",
		trace.HomeTeam, trace.AwayTeam, trace.Outcome, len(trace.Candidates),
	)
	query := `
		INSERT INTO worker_events (level, subsystem, action, message, metadata)
		VALUES ($1, $2, $3, $4, $5)`
	_, err = r.pool.Exec(ctx, query, "INFO", "HIGHLIGHT", "WATERFALL_TRACE", msg, payload)
	if err != nil {
		return fmt.Errorf("save waterfall trace %d: %w", trace.MatchID, err)
	}
	return nil
}

// SaveTelemetryState merges pipeline/event status into telemetry_state without clobbering siblings.
func (r *Repository) SaveTelemetryState(ctx context.Context, payload domain.CycleTelemetryPayload) error {
	var rawExisting []byte
	_ = r.pool.QueryRow(ctx, `SELECT payload FROM telemetry_state WHERE key = 'telemetry'`).Scan(&rawExisting)
	if len(rawExisting) > 0 {
		var existing domain.CycleTelemetryPayload
		if json.Unmarshal(rawExisting, &existing) == nil {
			payload = mergeTelemetryPayloads(existing, payload)
		}
	}
	bytes, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal telemetry payload: %w", err)
	}
	query := `
		INSERT INTO telemetry_state (key, payload, updated_at)
		VALUES ('telemetry', $1, NOW())
		ON CONFLICT (key) DO UPDATE SET
			payload = EXCLUDED.payload,
			updated_at = NOW()`
	_, err = r.pool.Exec(ctx, query, bytes)
	if err != nil {
		return fmt.Errorf("upsert telemetry_state: %w", err)
	}
	return nil
}

func mergeTelemetryPayloads(existing, incoming domain.CycleTelemetryPayload) domain.CycleTelemetryPayload {
	byName := make(map[string]domain.PipelineStatus, len(existing.Pipelines)+len(incoming.Pipelines))
	order := make([]string, 0, len(existing.Pipelines)+len(incoming.Pipelines))
	for _, p := range existing.Pipelines {
		if _, ok := byName[p.Name]; !ok {
			order = append(order, p.Name)
		}
		byName[p.Name] = p
	}
	for _, p := range incoming.Pipelines {
		if _, ok := byName[p.Name]; !ok {
			order = append(order, p.Name)
		}
		byName[p.Name] = p
	}
	merged := make([]domain.PipelineStatus, 0, len(order))
	for _, name := range order {
		merged = append(merged, byName[name])
	}
	incoming.Pipelines = merged
	if len(incoming.Events) == 0 && len(existing.Events) > 0 {
		incoming.Events = existing.Events
	}
	return incoming
}

// RecordEvent logs an individual operational event into worker_events.
func (r *Repository) RecordEvent(ctx context.Context, event domain.EventRecord) error {
	metadata, _ := json.Marshal(domain.TelemetryEventMeta{
		MatchID:  event.MatchID,
		Pipeline: event.Pipeline,
		Service:  event.Service,
	})
	query := `
		INSERT INTO worker_events (level, subsystem, action, message, metadata)
		VALUES ($1, $2, $3, $4, $5)`
	_, err := r.pool.Exec(ctx, query, event.Level, event.Pipeline, event.Service, event.Message, metadata)
	if err != nil {
		return fmt.Errorf("record event: %w", err)
	}
	return nil
}

// PruneOldWorkerNoise enforces TTL retention across worker events and operational telemetry tables.
func (r *Repository) PruneOldWorkerNoise(ctx context.Context) (int64, error) {
	queries := []string{
		`DELETE FROM public.worker_events WHERE timestamp < NOW() - INTERVAL '14 days'`,
		`DELETE FROM public.user_analytics_events WHERE created_at < NOW() - INTERVAL '30 days'`,
		`DELETE FROM public.app_crashes WHERE created_at < NOW() - INTERVAL '60 days'`,
		`DELETE FROM public.highlight_reports WHERE status <> 'pending' AND created_at < NOW() - INTERVAL '60 days'`,
		`DELETE FROM public.processed_webhook_events WHERE processed_at < NOW() - INTERVAL '90 days'`,
		`DELETE FROM public.api_usage_logs WHERE created_at < NOW() - INTERVAL '30 days'`,
	}
	var total int64
	for _, q := range queries {
		tag, err := r.pool.Exec(ctx, q)
		if err != nil {
			return total, fmt.Errorf("prune telemetry retention: %w", err)
		}
		total += tag.RowsAffected()
	}
	return total, nil
}

// SaveQuotaMetrics replaces only the quota block of the telemetry payload so other fields stay untouched.
func (r *Repository) SaveQuotaMetrics(ctx context.Context, quota domain.QuotaMetrics) error {
	raw, err := json.Marshal(quota)
	if err != nil {
		return fmt.Errorf("marshal quota metrics: %w", err)
	}
	_, err = r.pool.Exec(ctx, `
		INSERT INTO telemetry_state (key, payload, updated_at)
		VALUES ('telemetry', jsonb_build_object('quota', $1::jsonb), NOW())
		ON CONFLICT (key) DO UPDATE SET
			payload = jsonb_set(telemetry_state.payload, '{quota}', $1::jsonb, true),
			updated_at = NOW()`, string(raw))
	if err != nil {
		return fmt.Errorf("save quota metrics: %w", err)
	}
	return nil
}
