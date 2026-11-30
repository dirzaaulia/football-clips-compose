package daemon

import (
	"context"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const fcmLogRetentionDays = 30

func defaultTargetComps() []string {
	return []string{
		"PL", "PD", "SA", "BL1", "FL1", "CL", "EL", "ECL",
		"FAC", "EFL", "CDR", "DFB", "CIT", "SPL", "MLS", "DED", "PPL", "IDN",
		"ACL", "ACL2", "ENG2", "JPN1", "TUR1", "MEX1", "BEL1",
		"BRA", "ARG", "LIB", "SUD", "REC",
		"UNL", "WCQ_CONMEBOL", "WCQ_AFC", "WCQ_UEFA", "CNL", "WCQ_CONCACAF", "WCQ_CAF", "FRI",
	}
}

func defaultStandingsComps() []string {
	return []string{
		"PL", "PD", "SA", "BL1", "FL1", "CL", "SPL", "MLS", "DED", "PPL", "IDN", "BRA", "ARG",
		"ACL", "ACL2", "ENG2", "JPN1", "TUR1", "MEX1", "BEL1",
		"UNL", "CNL", "WCQ_CONMEBOL",
	}
}

func runSyncCycle(ctx context.Context, d *cycleDeps, fallbackComps []string) {
	cycleCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
	defer cancel()
	d.cycleRuns.Add(1)

	comps := fallbackComps
	if dbComps, err := d.repo.GetActiveCompetitionIDs(cycleCtx); err == nil && len(dbComps) > 0 {
		comps = dbComps
	}
	today := time.Now().UTC().Format("2006-01-02")
	report, err := d.syncUC.Execute(cycleCtx, comps, today, today)
	if err != nil {
		d.cycleErrs.Add(1)
		d.logger.Error("[SYNC_CYCLE_ERROR] Cycle execution failed", slog.String("err", err.Error()))
		return
	}
	d.lastSync.Store(time.Now().UTC().Unix())
	if report.LiveMatches > 0 && d.purge != nil {
		d.purge.PurgeMatchesCache(cycleCtx)
	}
	d.logger.Info("[SYNC_CYCLE_OK]",
		slog.Int("total", report.TotalIngested),
		slog.Int("live", report.LiveMatches),
		slog.Int64("duration_ms", report.DurationMs),
	)
}

func runHighlightCycle(ctx context.Context, d *cycleDeps) {
	cycleCtx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()
	pending, err := d.repo.GetPendingHighlights(cycleCtx, 25)
	if err != nil {
		d.cycleErrs.Add(1)
		d.logger.Error("[HL_CYCLE_ERROR] Failed to get pending highlights", slog.String("err", err.Error()))
		return
	}
	if len(pending) == 0 {
		return
	}
	sorted := domain.SortMatchesByPriority(pending, time.Now().UTC())
	processed, linked := 0, 0
	for _, m := range sorted {
		if processed >= 15 {
			break
		}
		trace, err := d.hlUC.Execute(cycleCtx, m)
		if err != nil {
			d.logger.Warn("[HL_CYCLE_WARN]", slog.Int64("match_id", m.ID), slog.String("err", err.Error()))
			continue
		}
		if trace != nil && trace.Outcome != "COOLDOWN_PROTECTED" {
			processed++
			if trace.Outcome == "LINKED" {
				linked++
			}
		}
	}
	if linked > 0 && d.purge != nil {
		d.purge.PurgeMatchesCache(cycleCtx)
	}
}

func runShortsCycle(ctx context.Context, d *cycleDeps) {
	cycleCtx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()
	count, err := d.shortsUC.Execute(cycleCtx, 80)
	if err != nil {
		d.logger.Warn("[SHORTS_CYCLE_WARN]", slog.String("err", err.Error()))
		return
	}
	if count > 0 {
		d.logger.Info("[SHORTS_CYCLE_OK]", slog.Int("ingested", count))
	}
}

func runStandingsCycle(ctx context.Context, d *cycleDeps, comps []string) {
	cycleCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	total, err := d.standings.Execute(cycleCtx, comps, 2026)
	if err != nil {
		d.logger.Warn("[STANDINGS_CYCLE_WARN]", slog.String("err", err.Error()))
		return
	}
	d.logger.Info("[STANDINGS_CYCLE_OK]", slog.Int("total_clubs", total))
}

func runEditorialCycle(ctx context.Context, d *cycleDeps) {
	cycleCtx, cancel := context.WithTimeout(ctx, 4*time.Minute)
	defer cancel()
	published, err := d.editorial.Execute(cycleCtx, time.Now().UTC())
	if err != nil {
		d.logger.Warn("[EDITORIAL_CYCLE_WARN]", slog.String("err", err.Error()))
		return
	}
	if published {
		d.logger.Info("[EDITORIAL_CYCLE_OK] Published new tactical dossier")
	}
}

func runTelemetryPrune(ctx context.Context, d *cycleDeps) {
	pruneCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	if deleted, err := d.repo.PruneOldWorkerNoise(pruneCtx); err != nil {
		d.logger.Warn("[TELEMETRY_PRUNE_WARN]", slog.String("err", err.Error()))
	} else if deleted > 0 {
		d.logger.Info("[TELEMETRY_PRUNE_OK]", slog.Int64("deleted_noise_rows", deleted))
	}
}

func runHighlightReportCycle(ctx context.Context, d *cycleDeps) {
	if d.discord == nil {
		return
	}
	cycleCtx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	reports, err := d.repo.GetPendingHighlightReports(cycleCtx, 10)
	if err != nil {
		d.logger.Warn("[REPORT_CYCLE_WARN]", slog.String("err", err.Error()))
		return
	}
	for _, rep := range reports {
		msgID, err := d.discord.SendHighlightReport(cycleCtx, rep)
		if err != nil {
			d.logger.Warn("[REPORT_FORWARD_ERR]", slog.Int64("report_id", rep.ID), slog.String("err", err.Error()))
			continue
		}
		if err := d.repo.MarkHighlightReportNotified(cycleCtx, rep.ID, msgID); err != nil {
			d.logger.Warn("[REPORT_MARK_ERR]", slog.Int64("report_id", rep.ID), slog.String("err", err.Error()))
		}
	}
}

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
