package daemon

import (
	"context"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/fcm"
	"github.com/dirzaaulia/footballclips/core-go/adapters/gcpmonitoring"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

// newQuotaReconciler reads YouTube quota from Cloud Monitoring with the existing service account; without
// credentials it degrades to the daemon counter.
func newQuotaReconciler(yt *youtube.Client, repo *postgres.Repository, logger *slog.Logger) *usecases.ReconcileQuotaUseCase {
	credPath := firstNonEmpty(os.Getenv("GOOGLE_APPLICATION_CREDENTIALS"), "/home/ubuntu/jarvis/credentials/gcp-highlightdata.json")
	tp, err := fcm.NewTokenProvider(credPath)
	if err != nil {
		logger.Warn("[QUOTA_SYNC] Monitoring credentials unavailable, using daemon counter", slog.String("err", err.Error()))
		return usecases.NewReconcileQuotaUseCase(yt, nil, repo, logger)
	}
	reader := gcpmonitoring.NewQuotaReader(tp.WithScope(gcpmonitoring.MonitoringScope)).
		WithLimitTokens(tp.WithScope(gcpmonitoring.ServiceUsageScope))
	return usecases.NewReconcileQuotaUseCase(yt, reader, repo, logger)
}

// currentQuotaMetrics snapshots today's quota with its source.
func currentQuotaMetrics(d *cycleDeps, now time.Time) domain.QuotaMetrics {
	source, syncedAt := d.ytClient.QuotaSyncInfo()
	if source == "" {
		source = usecases.QuotaSourceLocal
	}
	return domain.NewQuotaMetrics(d.ytClient.GetQuotaUsed(), d.ytClient.DailyLimit(), d.quotaUC.Latest(), source, syncedAt, now)
}

// runQuotaSync reconciles the counter with Google and refreshes the telemetry quota card.
func runQuotaSync(ctx context.Context, d *cycleDeps) {
	syncCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	_, _, _ = d.quotaUC.Execute(syncCtx)
	if err := d.repo.SaveQuotaMetrics(syncCtx, currentQuotaMetrics(d, time.Now().UTC())); err != nil {
		d.logger.Warn("[QUOTA_SYNC] telemetry update failed", slog.String("err", err.Error()))
	}
}

// ReconcileQuotaOnce lets CLI tools start from Google's recorded usage so they never overspend the daily quota.
func ReconcileQuotaOnce(ctx context.Context, yt *youtube.Client, repo *postgres.Repository, logger *slog.Logger) *youtube.Client {
	used, source, err := newQuotaReconciler(yt, repo, logger).Execute(ctx)
	if err != nil {
		logger.Warn("[QUOTA_SYNC] CLI continuing with daemon counter", slog.String("err", err.Error()))
	}
	logger.Info("[QUOTA_START]", slog.Int("used_today", used), slog.Int("remaining", yt.GetRemainingQuota()), slog.String("source", source))
	return yt
}
