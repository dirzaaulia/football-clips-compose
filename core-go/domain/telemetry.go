package domain

import "time"

// QuotaMetrics tracks YouTube Data API v3 quota usage for the Telemetry hub.
// The first block is the contract read by the web UI; the legacy block is kept for older readers.
type QuotaMetrics struct {
	HitsToday       int        `json:"hits_today"`
	Limit           int        `json:"limit"` // Approved: 60,000 | Target: 54,000
	Remaining       int        `json:"remaining"`
	PTDate          string     `json:"pt_date"`
	ResetsAt        *time.Time `json:"resets_at,omitempty"`
	HoursUntilReset float64    `json:"hours_until_reset"`
	IsExhausted     bool       `json:"is_exhausted"`
	SearchHits      int        `json:"search_hits"`
	SearchLimit     int        `json:"search_limit,omitempty"`
	Source          string     `json:"source,omitempty"` // cloud_monitoring | daemon_counter
	SyncedAt        *time.Time `json:"synced_at,omitempty"`

	UsedToday      int     `json:"used_today"`
	DailyLimit     int     `json:"daily_limit"`
	PercentageUsed float64 `json:"percentage_used"`
}

// NewQuotaMetrics builds the telemetry quota block. Google's snapshot wins when present; otherwise the
// daemon counter is reported and marked as such.
func NewQuotaMetrics(localUsed, localLimit int, snap QuotaSnapshot, source string, syncedAt, now time.Time) QuotaMetrics {
	used, limit := localUsed, localLimit
	if source == "cloud_monitoring" {
		used = snap.Units
		if snap.UnitsLimit > 0 {
			limit = snap.UnitsLimit
		}
	}
	day := PacificQuotaDay(now)
	remaining := max(limit-used, 0)
	m := QuotaMetrics{
		HitsToday:       used,
		Limit:           limit,
		Remaining:       remaining,
		PTDate:          day.Date,
		ResetsAt:        &day.ResetAt,
		HoursUntilReset: day.ResetAt.Sub(now).Hours(),
		IsExhausted:     remaining == 0,
		SearchHits:      snap.Searches,
		SearchLimit:     snap.SearchLimit,
		Source:          source,
		UsedToday:       used,
		DailyLimit:      limit,
		PercentageUsed:  float64(used) * 100 / float64(max(limit, 1)),
	}
	if !syncedAt.IsZero() {
		m.SyncedAt = &syncedAt
	}
	return m
}

// PipelineStatus tracks the health of an operational pipeline.
type PipelineStatus struct {
	Name           string     `json:"name"`
	Status         string     `json:"status"` // IDLE | RUNNING | DEGRADED | ERROR
	LastRun        *time.Time `json:"last_run,omitempty"`
	ItemsProcessed int        `json:"items_processed"`
	ErrorsCount    int        `json:"errors_count"`
}

// EventRecord models a granular diagnostic log event.
type EventRecord struct {
	ID        string    `json:"id,omitempty"`
	CreatedAt time.Time `json:"created_at"`
	Pipeline  string    `json:"pipeline"`
	Service   string    `json:"service"`
	Level     string    `json:"level"` // INFO | WARN | ERROR
	MatchID   *int64    `json:"match_id,omitempty"`
	JobID     *string   `json:"job_id,omitempty"`
	TraceID   *string   `json:"trace_id,omitempty"`
	Message   string    `json:"message"`
}

// CycleTelemetryPayload models the aggregated telemetry state persisted to PostgreSQL.
type CycleTelemetryPayload struct {
	CycleID    string           `json:"cycle_id"`
	StartedAt  time.Time        `json:"started_at"`
	EndedAt    *time.Time       `json:"ended_at,omitempty"`
	DurationMs int64            `json:"duration_ms"`
	Quota      QuotaMetrics     `json:"quota"`
	Pipelines  []PipelineStatus `json:"pipelines"`
	Events     []EventRecord    `json:"events"`
}
