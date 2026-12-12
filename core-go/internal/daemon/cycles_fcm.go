package daemon

import (
	"context"
	"log/slog"
	"time"
)

func runFCMDailySync(ctx context.Context, d *cycleDeps) {
	syncCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
	defer cancel()
	if deleted, err := d.repo.PruneFCMDispatchLog(syncCtx, fcmLogRetentionDays); err != nil {
		d.logger.Warn("[FCM_LOG_PRUNE_WARN]", slog.String("err", err.Error()))
	} else if deleted > 0 {
		d.logger.Info("[FCM_LOG_PRUNE_OK]", slog.Int64("deleted", deleted))
	}
	if d.fcmData == nil {
		return
	}
	days, err := d.fcmData.FetchDeliveryData(syncCtx)
	if err != nil {
		d.logger.Warn("[FCM_DATA_WARN]", slog.String("err", err.Error()))
		return
	}
	if err := d.repo.UpsertFCMDelivery(syncCtx, days); err != nil {
		d.logger.Warn("[FCM_DATA_WARN]", slog.String("err", err.Error()))
	}
}
