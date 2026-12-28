package daemon

import (
	"context"
	"fmt"
	"log/slog"
	"time"
)

// runShortStatsRefresh replaces the ingest-time like snapshot with live YouTube counts for every retained Short
// and retires Shorts YouTube no longer serves (about 60 quota units for 3,000 Shorts).
func retireGoneShorts(ctx context.Context, d *cycleDeps, total int, gone []string) int64 {
	if len(gone) == 0 {
		return 0
	}
	if isMassDrop(total, len(gone)) {
		msg := fmt.Sprintf("Shorts stats refresh refused bulk delete: %d/%d Shorts missing (>20%% guard)", len(gone), total)
		d.logger.Warn("[SHORTS_STATS_GUARD]", slog.String("msg", msg))
		sendRateLimitedAlert(ctx, d, "shorts_stats_guard", "Shorts mass-delete guard tripped", msg, true)
		return 0
	}
	removed, err := d.repo.DeleteShortsByVideoID(ctx, gone)
	if err != nil {
		d.logger.Warn("[SHORTS_STATS_REFRESH] retire failed", slog.String("err", err.Error()))
	}
	return removed
}

func runShortStatsRefresh(ctx context.Context, d *cycleDeps) {
	refreshCtx, cancel := context.WithTimeout(ctx, 3*time.Minute)
	defer cancel()
	ids, err := d.repo.ListLiveShortIDs(refreshCtx)
	if err != nil || len(ids) == 0 {
		if err != nil {
			d.logger.Warn("[SHORTS_STATS_REFRESH] list failed", slog.String("err", err.Error()))
		}
		return
	}
	stats, err := d.ytClient.FetchShortStats(refreshCtx, ids)
	if err != nil {
		d.logger.Warn("[SHORTS_STATS_REFRESH] fetch incomplete", slog.String("err", err.Error()))
		if len(stats) == 0 {
			return
		}
	}
	updated, gone := 0, make([]string, 0)
	for _, id := range ids {
		st, ok := stats[id]
		if !ok || !st.Embeddable {
			gone = append(gone, id)
			continue
		}
		if aerr := d.repo.ApplyShortStats(refreshCtx, id, st); aerr != nil {
			d.logger.Warn("[SHORTS_STATS_REFRESH] apply failed", slog.String("video_id", id), slog.String("err", aerr.Error()))
			continue
		}
		updated++
	}
	removed := int64(0)
	if err == nil {
		removed = retireGoneShorts(refreshCtx, d, len(ids), gone)
	}
	d.logger.Info("[SHORTS_STATS_REFRESH]", slog.Int("updated", updated), slog.Int("retired", int(removed)), slog.Int("checked", len(ids)))
}
