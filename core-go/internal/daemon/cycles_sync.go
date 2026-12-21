package daemon

import (
	"context"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/websub"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

func runSyncCycle(ctx context.Context, d *cycleDeps, fallbackComps []string) time.Duration {
	cycleCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	d.cycleRuns.Add(1)

	now := time.Now().UTC()
	reconciled := reconcileStaleMatches(cycleCtx, d)
	allComps := resolveTargetComps(cycleCtx, d, fallbackComps)
	comps, isFullSweep := resolveLiveWindowComps(cycleCtx, d, now, allComps)
	if len(comps) == 0 {
		if reconciled > 0 && d.purge != nil {
			d.purge.PurgeMatchesCache(cycleCtx)
		}
		return scheduleNextSync(cycleCtx, d, now, 0)
	}
	yesterday := now.AddDate(0, 0, -1).Format("2006-01-02")
	report, err := d.syncUC.Execute(cycleCtx, comps, yesterday, now.Format("2006-01-02"))
	if err != nil {
		recordSyncFailure(cycleCtx, d, now, err)
		return 60 * time.Second
	}

	d.lastSync.Store(now.Unix())
	if isFullSweep {
		d.lastFullSync.Store(now.Unix())
	}
	if closed, err := d.repo.AutoFinishStaleMatches(cycleCtx, 4*time.Hour); err == nil && closed > 0 {
		d.logger.Info("[AUTO_FINISHED_STALE]", slog.Int64("count", closed))
		reconciled += int(closed)
	}
	prevLive := d.liveMatches.Swap(int64(report.LiveMatches))
	if (report.LiveMatches > 0 || prevLive > 0 || reconciled > 0) && d.purge != nil {
		d.purge.PurgeMatchesCache(cycleCtx)
	}
	persistTelemetrySnapshot(cycleCtx, d, "SYNC", now, report.TotalIngested, 0)
	logSyncSuccess(d, len(comps), report)
	return scheduleNextSync(cycleCtx, d, now, report.LiveMatches)
}

func scheduleNextSync(ctx context.Context, d *cycleDeps, now time.Time, liveMatches int) time.Duration {
	nextWait := computeNextSyncInterval(ctx, d, now, liveMatches)
	d.nextSyncDeadline.Store(now.Add(nextWait).Unix())
	return nextWait
}

func recordSyncFailure(ctx context.Context, d *cycleDeps, now time.Time, err error) {
	d.cycleErrs.Add(1)
	d.logger.Error("[SYNC_CYCLE_ERROR] Cycle execution failed", slog.String("err", err.Error()))
	_ = d.repo.RecordEvent(ctx, domain.EventRecord{
		CreatedAt: now, Pipeline: "SYNC", Service: "fc-daemon",
		Level: "ERROR", Message: err.Error(),
	})
	persistTelemetrySnapshot(ctx, d, "SYNC", now, 0, 1)
}

func logSyncSuccess(d *cycleDeps, comps int, report *usecases.SyncReport) {
	d.logger.Info("[SYNC_CYCLE_OK]",
		slog.Int("comps", comps),
		slog.Int("total", report.TotalIngested),
		slog.Int("live", report.LiveMatches),
		slog.Int64("duration_ms", report.DurationMs),
	)
}

func resolveLiveWindowComps(ctx context.Context, d *cycleDeps, now time.Time, allComps []string) ([]string, bool) {
	if now.Unix()-d.lastFullSync.Load() >= 2*3600 {
		return allComps, true
	}
	windowMatches, err := d.repo.GetMatchesForSync(ctx, now.Add(-4*time.Hour), now.Add(45*time.Minute))
	if err != nil {
		return allComps, true
	}
	seen := make(map[string]struct{})
	var active []string
	for _, m := range windowMatches {
		if m.Status == "FINISHED" || m.Status == "POSTPONED" || m.Status == "CANCELLED" || m.Status == "AWARDED" || m.Status == "ABANDONED" {
			continue
		}
		if m.CompetitionID == "" {
			continue
		}
		if _, ok := seen[m.CompetitionID]; !ok {
			seen[m.CompetitionID] = struct{}{}
			active = append(active, m.CompetitionID)
		}
	}
	return active, false
}

func runUpcomingFixturesCycle(ctx context.Context, d *cycleDeps, fallbackComps []string) {
	cycleCtx, cancel := context.WithTimeout(ctx, 120*time.Second)
	defer cancel()
	comps := resolveTargetComps(cycleCtx, d, fallbackComps)
	now := time.Now().UTC()
	total := 0
	// ESPN client caps scoreboard windows at 7 days; split the 14-day lookahead into two chunks.
	for _, offset := range []int{0, 7} {
		from := now.AddDate(0, 0, offset).Format("2006-01-02")
		to := now.AddDate(0, 0, offset+6).Format("2006-01-02")
		report, err := d.syncUC.Execute(cycleCtx, comps, from, to)
		if err != nil {
			d.logger.Warn("[UPCOMING_SYNC_WARN]", slog.String("from", from), slog.String("err", err.Error()))
			continue
		}
		total += report.TotalIngested
	}
	d.logger.Info("[UPCOMING_SYNC_OK]", slog.Int("total", total))
}

func resolveTargetComps(ctx context.Context, d *cycleDeps, fallbackComps []string) []string {
	if dbComps, err := d.repo.GetActiveCompetitionIDs(ctx); err == nil && len(dbComps) > 0 {
		return dbComps
	}
	return fallbackComps
}

func computeNextSyncInterval(ctx context.Context, d *cycleDeps, now time.Time, liveCount int) time.Duration {
	if liveCount > 0 {
		return 60 * time.Second
	}
	upcoming, err := d.repo.GetMatchesForSync(ctx, now.Add(-4*time.Hour), now.Add(2*time.Hour))
	if err != nil {
		return 30 * time.Minute
	}
	var earliestKickoff time.Time
	for _, m := range upcoming {
		if m.IsLive() {
			return 60 * time.Second
		}
		if m.Status == "TIMED" || m.Status == "SCHEDULED" {
			if earliestKickoff.IsZero() || m.UTCDate.Before(earliestKickoff) {
				earliestKickoff = m.UTCDate
			}
		}
	}
	if !earliestKickoff.IsZero() {
		wait := time.Until(earliestKickoff)
		if wait <= 45*time.Minute {
			if wait < 60*time.Second {
				return 60 * time.Second
			}
			if wait < 30*time.Minute {
				return wait
			}
			return 30 * time.Minute
		}
		if wait < 2*time.Hour {
			return wait
		}
	}
	return 2 * time.Hour
}

func persistTelemetrySnapshot(ctx context.Context, d *cycleDeps, pipeline string, startedAt time.Time, items, errs int) {
	endedAt := time.Now().UTC()
	if startedAt.IsZero() {
		startedAt = endedAt
	}
	status := "OK"
	if errs > 0 && items == 0 {
		status = "ERROR"
	} else if errs > 0 {
		status = "PARTIAL"
	}
	quota := currentQuotaMetrics(d, endedAt)
	payload := domain.CycleTelemetryPayload{
		CycleID:   startedAt.Format("20060102-150405"),
		StartedAt: startedAt,
		EndedAt:   &endedAt,
		Quota:     quota,
		Pipelines: []domain.PipelineStatus{
			{Name: pipeline, Status: status, LastRun: &endedAt, ItemsProcessed: items, ErrorsCount: errs},
		},
	}
	_ = d.repo.SaveTelemetryState(ctx, payload)
}

func renewWebSubLeases(ctx context.Context, d *cycleDeps) (int, error) {
	if d.websubRenewer == nil {
		return 0, nil
	}
	channels := collectWebSubChannelIDs(ctx, d)
	if len(channels) == 0 {
		return 0, nil
	}
	return d.websubRenewer.RenewChannels(ctx, channels)
}

func collectWebSubChannelIDs(ctx context.Context, d *cycleDeps) []string {
	seen := make(map[string]struct{})
	var ids []string
	add := func(cid string) {
		if cid == "" {
			return
		}
		if _, ok := seen[cid]; !ok {
			seen[cid] = struct{}{}
			ids = append(ids, cid)
		}
	}
	if clubs, err := d.repo.GetActiveClubChannels(ctx, 150); err == nil {
		for _, c := range clubs {
			add(c.ChannelID)
		}
	}
	if leagues, err := d.repo.GetBroadcasterAndLeagueChannels(ctx); err == nil {
		for _, l := range leagues {
			add(l.ChannelID)
		}
	}
	return ids
}

func reconcileStaleMatches(ctx context.Context, d *cycleDeps) int {
	if d == nil || d.repo == nil || d.syncUC == nil {
		return 0
	}
	stale, err := d.repo.GetStaleNonTerminalMatches(ctx, 150*time.Minute)
	if err != nil || len(stale) == 0 {
		return 0
	}
	updated := d.syncUC.ReconcileStaleMatches(ctx, stale)
	if closed, err := d.repo.AutoFinishStaleMatches(ctx, 4*time.Hour); err == nil && closed > 0 {
		d.logger.Info("[AUTO_FINISHED_STALE]", slog.Int64("count", closed))
		updated += int(closed)
	}
	return updated
}

var _ = websub.NewRenewer
