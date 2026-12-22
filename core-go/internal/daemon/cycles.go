package daemon

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

const fcmLogRetentionDays = 30

func defaultTargetComps() []string { return domain.FeedCodes(false) }

func defaultStandingsComps() []string { return domain.FeedCodes(true) }

func runHighlightCycle(ctx context.Context, d *cycleDeps) {
	cycleCtx, cancel := context.WithTimeout(ctx, 5*time.Minute)
	defer cancel()
	pending, err := d.repo.GetPendingHighlights(cycleCtx, 200)
	if err != nil {
		d.cycleErrs.Add(1)
		d.logger.Error("[HL_CYCLE_ERROR] Failed to get pending highlights", slog.String("err", err.Error()))
		return
	}
	if len(pending) == 0 {
		d.pendingHl.Store(0)
		d.lastHlSuccess.Store(time.Now().UTC().Unix())
		if archiveLinked := runArchiveSurplusIfBudget(cycleCtx, d); archiveLinked > 0 && d.purge != nil {
			d.purge.PurgeMatchesCache(cycleCtx)
		}
		return
	}
	d.pendingHl.Store(int64(len(pending)))
	logWeekCoverage(cycleCtx, d)
	if len(pending) >= 20 && shouldWarnCoverage(d, time.Now()) {
		d.logger.Warn("[COVERAGE_ALERT] High unlinked/non-perfect backlog detected",
			slog.Int("pending_matches", len(pending)),
		)
	}
	startedAt := time.Now().UTC()
	processed, linked, errs := processPendingHighlights(cycleCtx, d, pending)
	if processed < highlightsPerCycle && cycleCtx.Err() == nil {
		linked += runArchiveSurplusIfBudget(cycleCtx, d)
	}
	finishHighlightCycle(d, startedAt, linked, errs)
}

// highlightsPerCycle caps non-cooldown highlight searches per cycle.
const highlightsPerCycle = 30

// processPendingHighlights runs the highlight use case over pending matches in
// priority order, each with its own timeout, until the per-cycle cap is hit.
func processPendingHighlights(ctx context.Context, d *cycleDeps, pending []domain.Match) (processed, linked, errs int) {
	for _, m := range pending {
		if processed >= highlightsPerCycle || ctx.Err() != nil {
			break
		}
		matchCtx, mCancel := context.WithTimeout(ctx, 90*time.Second)
		trace, err := d.hlUC.Execute(matchCtx, m)
		mCancel()
		if err != nil {
			if errors.Is(err, domain.ErrQuotaExhausted) {
				d.logger.Warn("[HL_CYCLE_QUOTA_EXHAUSTED] Deferring remaining pending highlights until reset",
					slog.Int64("match_id", m.ID))
				sendRateLimitedAlert(ctx, d, "yt_quota_exhausted", "YouTube daily quota exhausted",
					"Highlight pipeline deferred pending matches until Pacific midnight reset (08:00 UTC / 15:00 WIB).", true)
				break
			}
			errs++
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
	return processed, linked, errs
}

// runArchiveSurplusIfBudget spends surplus YouTube quota on archive backfill.
func runArchiveSurplusIfBudget(ctx context.Context, d *cycleDeps) int {
	// Archive seasons are immutable: surplus-quota archive backfill runs only when the owner enables it.
	if d.ytClient == nil || os.Getenv("ARCHIVE_BACKFILL_ENABLED") != "true" {
		return 0
	}
	budgets := domain.AllocateQuotaBudgets(d.ytClient.GetRemainingQuota())
	if !budgets.AllowArchiveBackfill || budgets.P3ArchiveMaxMatches <= 0 {
		return 0
	}
	return runArchiveSurplusCycle(ctx, d, budgets.P3ArchiveMaxMatches)
}

func finishHighlightCycle(d *cycleDeps, startedAt time.Time, linked, errs int) {
	if errs == 0 || linked > 0 {
		d.lastHlSuccess.Store(time.Now().UTC().Unix())
	}
	if linked > 0 && d.purge != nil {
		purgeCtx, pCancel := context.WithTimeout(context.Background(), 5*time.Second)
		d.purge.PurgeMatchesCache(purgeCtx)
		pCancel()
	}
	snapCtx, sCancel := context.WithTimeout(context.Background(), 5*time.Second)
	persistTelemetrySnapshot(snapCtx, d, "HIGHLIGHT", startedAt, linked, errs)
	sCancel()
}

func runArchiveSurplusCycle(ctx context.Context, d *cycleDeps, maxMatches int) int {
	archive, err := d.repo.GetArchiveBackfillHighlights(ctx, maxMatches)
	if err != nil || len(archive) == 0 {
		return 0
	}
	linked := 0
	for _, m := range archive {
		matchCtx, mCancel := context.WithTimeout(ctx, 90*time.Second)
		trace, err := d.hlUC.Execute(matchCtx, m)
		mCancel()
		if err != nil {
			if errors.Is(err, domain.ErrQuotaExhausted) {
				d.logger.Warn("[ARCHIVE_BACKFILL_QUOTA_EXHAUSTED]", slog.Int64("match_id", m.ID))
				break
			}
			d.logger.Warn("[ARCHIVE_BACKFILL_WARN]", slog.Int64("match_id", m.ID), slog.String("err", err.Error()))
			continue
		}
		if trace != nil && trace.Outcome == "LINKED" {
			linked++
		}
	}
	return linked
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
	season := domain.ActiveSeason(time.Now().UTC())
	total, err := d.standings.Execute(cycleCtx, comps, season)
	if err != nil {
		d.logger.Warn("[STANDINGS_CYCLE_WARN]", slog.String("err", err.Error()))
		return
	}
	if total > 0 && d.purge != nil {
		d.purge.PurgeMatchesCache(cycleCtx)
	}
	d.logger.Info("[STANDINGS_CYCLE_OK]", slog.Int("season", season), slog.Int("total_clubs", total))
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
		d.logger.Info("[EDITORIAL_CYCLE_OK] Published new match report")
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
	sentKeys := make(map[string]string)
	for _, rep := range reports {
		processSingleHighlightReport(cycleCtx, d, rep, sentKeys)
	}
}

func processSingleHighlightReport(
	ctx context.Context,
	d *cycleDeps,
	rep domain.HighlightReport,
	sentKeys map[string]string,
) {
	key := fmt.Sprintf("%d:%s", rep.MatchID, rep.ReportedVideoID)
	if existingMsgID, dup := sentKeys[key]; dup {
		_ = d.repo.MarkHighlightReportNotified(ctx, rep.ID, existingMsgID)
		return
	}
	var probe usecases.ReportVideoProbe
	if d.shortsProbe != nil {
		probe = d.shortsProbe
	}
	reporterCount, _ := d.repo.CountDistinctReportsForVideo(ctx, rep.MatchID, rep.ReportedVideoID)
	verification := usecases.VerifyHighlightReport(ctx, probe, rep, reporterCount)
	rep.Verification = &verification
	if verification.AutoClose {
		recordAutoVerifiedReport(ctx, d, rep, verification)
		return
	}
	msgID, err := d.discord.SendHighlightReport(ctx, rep)
	if err != nil {
		d.logger.Warn("[REPORT_FORWARD_ERR]", slog.Int64("report_id", rep.ID), slog.String("err", err.Error()))
		return
	}
	sentKeys[key] = msgID
	if err := d.repo.MarkHighlightReportNotified(ctx, rep.ID, msgID); err != nil {
		d.logger.Warn("[REPORT_MARK_ERR]", slog.Int64("report_id", rep.ID), slog.String("err", err.Error()))
	}
}

func recordAutoVerifiedReport(ctx context.Context, d *cycleDeps, rep domain.HighlightReport, v domain.ReportVerification) {
	_ = d.repo.MarkHighlightReportResolved(ctx, rep.ID, "auto_verified")
	_ = d.repo.RecordEvent(ctx, domain.EventRecord{
		CreatedAt: time.Now().UTC(),
		Pipeline:  "REPORT",
		Service:   "fc-daemon",
		Level:     "INFO",
		TraceID:   &rep.ReportedVideoID,
		Message:   fmt.Sprintf("[REPORT_AUTO_VERIFIED] report=%d match=%d reason=%s title=%q", rep.ID, rep.MatchID, rep.Reason, v.YouTubeTitle),
	})
	d.logger.Info("[REPORT_AUTO_VERIFIED]", slog.Int64("report_id", rep.ID), slog.Int64("match_id", rep.MatchID), slog.String("reason", rep.Reason))
}
