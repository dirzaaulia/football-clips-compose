package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// Quota sources reported in telemetry.
const (
	QuotaSourceGoogle = "cloud_monitoring"
	QuotaSourceLocal  = "daemon_counter"
)

type quotaGauge interface {
	GetQuotaUsed() int
	SyncQuotaFloor(units int, source string) int
}

type searchGauge interface {
	SyncSearchUsage(used, limit int)
}

type quotaSnapshotFetcher interface {
	FetchSnapshot(ctx context.Context, since time.Time) (domain.QuotaSnapshot, error)
}

type quotaFloorStore interface {
	RaiseDailyQuota(ctx context.Context, quotaDate string, units int) error
}

// ReconcileQuotaUseCase aligns the daemon quota counter with what Google has actually recorded.
type ReconcileQuotaUseCase struct {
	gauge   quotaGauge
	fetcher quotaSnapshotFetcher
	mu      sync.Mutex
	latest  domain.QuotaSnapshot
	store   quotaFloorStore
	logger  *slog.Logger
	now     func() time.Time
}

// NewReconcileQuotaUseCase wires the reconciler; fetcher may be nil when Monitoring access is not configured.
func NewReconcileQuotaUseCase(g quotaGauge, f quotaSnapshotFetcher, s quotaFloorStore, l *slog.Logger) *ReconcileQuotaUseCase {
	return &ReconcileQuotaUseCase{gauge: g, fetcher: f, store: s, logger: l, now: time.Now}
}

// Execute raises today's counter to Google's figure (never lowers it) and returns the applied usage and its source.
func (uc *ReconcileQuotaUseCase) Execute(ctx context.Context) (int, string, error) {
	if uc.fetcher == nil {
		return uc.gauge.SyncQuotaFloor(0, QuotaSourceLocal), QuotaSourceLocal, nil
	}
	day := domain.PacificQuotaDay(uc.now())
	snap, err := uc.fetcher.FetchSnapshot(ctx, day.StartAt)
	if err != nil {
		local := uc.gauge.SyncQuotaFloor(0, QuotaSourceLocal)
		uc.logger.Warn("[QUOTA_SYNC_ERROR] using daemon counter", slog.String("err", err.Error()))
		return local, QuotaSourceLocal, fmt.Errorf("fetch google quota: %w", err)
	}
	local := uc.gauge.GetQuotaUsed()
	uc.mu.Lock()
	uc.latest = snap
	uc.mu.Unlock()
	if searches, ok := uc.gauge.(searchGauge); ok {
		searches.SyncSearchUsage(snap.Searches, snap.SearchLimit)
	}
	google := snap.Units
	applied := uc.gauge.SyncQuotaFloor(google, QuotaSourceGoogle)
	if err := uc.store.RaiseDailyQuota(ctx, day.Date, applied); err != nil {
		uc.logger.Warn("[QUOTA_PERSIST_ERROR] reconciled quota not stored", slog.String("err", err.Error()))
	}
	uc.logger.Info("[QUOTA_SYNC]", slog.Int("google", google), slog.Int("searches", snap.Searches), slog.Int("local", local), slog.Int("applied", applied))
	return applied, QuotaSourceGoogle, nil
}

// Latest returns Google's most recent snapshot (zero before the first successful sync).
func (uc *ReconcileQuotaUseCase) Latest() domain.QuotaSnapshot {
	uc.mu.Lock()
	defer uc.mu.Unlock()
	return uc.latest
}
