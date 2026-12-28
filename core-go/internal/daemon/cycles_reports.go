package daemon

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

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
