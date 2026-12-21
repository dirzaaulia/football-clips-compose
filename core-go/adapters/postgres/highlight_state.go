package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"time"
)

// UpsertMatchHighlightState keeps public.match_highlight_state synchronized live from fc-daemon.
func (r *Repository) UpsertMatchHighlightState(
	ctx context.Context,
	matchID int64,
	status string,
	coveragePct *float64,
	classification, reason string,
) error {
	evidence, err := json.Marshal(map[string]any{
		"classification": classification,
		"reason":         reason,
	})
	if err != nil {
		return fmt.Errorf("marshal highlight state evidence: %w", err)
	}
	var pct *float32
	if coveragePct != nil {
		v := float32(*coveragePct)
		pct = &v
	}
	_, err = r.pool.Exec(ctx, `
		INSERT INTO public.match_highlight_state (match_id, status, coverage_pct, last_searched_at, evidence, audited_at)
		VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
		ON CONFLICT (match_id) DO UPDATE SET
		  status = EXCLUDED.status,
		  coverage_pct = EXCLUDED.coverage_pct,
		  last_searched_at = COALESCE(EXCLUDED.last_searched_at, match_highlight_state.last_searched_at),
		  evidence = EXCLUDED.evidence,
		  audited_at = NOW()`,
		matchID, status, pct, time.Now().UTC(), evidence)
	if err != nil {
		return fmt.Errorf("upsert match_highlight_state %d: %w", matchID, err)
	}
	return nil
}
