package main

import (
	"context"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/fcm"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
)

const fcmLogRetentionDays = 30

// startFCMDailySync pulls FCM Data API aggregates and prunes the dispatch log once a day.
func startFCMDailySync(ctx context.Context, data *fcm.DataClient, repo *postgres.Repository, logger *slog.Logger) {
	run := func() {
		syncCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
		defer cancel()
		if deleted, err := repo.PruneFCMDispatchLog(syncCtx, fcmLogRetentionDays); err != nil {
			logger.Warn("[FCM_LOG_PRUNE_WARN]", slog.String("err", err.Error()))
		} else if deleted > 0 {
			logger.Info("[FCM_LOG_PRUNE_OK]", slog.Int64("deleted", deleted))
		}
		if data == nil {
			return
		}
		days, err := data.FetchDeliveryData(syncCtx)
		if err != nil {
			logger.Warn("[FCM_DATA_WARN]", slog.String("err", err.Error()))
			return
		}
		if err := repo.UpsertFCMDelivery(syncCtx, days); err != nil {
			logger.Warn("[FCM_DATA_WARN]", slog.String("err", err.Error()))
			return
		}
		logger.Info("[FCM_DATA_OK]", slog.Int("days", len(days)))
	}
	go func() {
		run()
		ticker := time.NewTicker(24 * time.Hour)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				run()
			}
		}
	}()
}
