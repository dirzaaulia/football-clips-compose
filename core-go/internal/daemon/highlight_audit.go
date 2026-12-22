package daemon

import (
	"context"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const minLinkedPct = 80.0

// runDailyHighlightAudit checks every active-season linked highlight against the shared criteria, measures
// coverage and backlog, records the result in worker_events and alerts when anything is off.
func runDailyHighlightAudit(ctx context.Context, d *cycleDeps) {
	auditCtx, cancel := context.WithTimeout(ctx, 40*time.Minute)
	defer cancel()
	matches, err := d.repo.GetAuditMatches(auditCtx)
	if err != nil {
		d.logger.Error("[DAILY_AUDIT_ERROR] load matches", slog.String("err", err.Error()))
		return
	}
	facts, factsErr := d.ytClient.FetchVideoFacts(auditCtx, linkedIDs(matches))
	if factsErr != nil {
		d.logger.Warn("[DAILY_AUDIT_WARN] video facts incomplete; skipping auto-repair", slog.String("err", factsErr.Error()))
	}
	verdicts, verdictsErr := d.repo.GetVerdicts(auditCtx, linkedIDs(matches))
	if verdictsErr != nil {
		d.logger.Warn("[DAILY_AUDIT_WARN] verdicts load failed; skipping auto-repair", slog.String("err", verdictsErr.Error()))
	}
	audit := domain.BuildHighlightAudit(domain.AuditInput{
		Matches: matches, Facts: facts, Verdicts: verdicts, IsOfficial: d.ytClient.IsOfficialChannel,
	})
	audit.NeverSwept = neverSwept(matches)
	repaired := 0
	if factsErr == nil && verdictsErr == nil {
		repaired = repairAudit(auditCtx, d, audit, matches, facts)
	}
	reportAudit(auditCtx, d, audit, repaired)
}

func linkedIDs(matches []domain.Match) []string {
	seen := map[string]struct{}{}
	var ids []string
	for _, m := range matches {
		for _, id := range []*string{m.HighlightVideoID, m.BackupHighlightVideoID} {
			if id == nil || *id == "" {
				continue
			}
			if _, dup := seen[*id]; !dup {
				seen[*id] = struct{}{}
				ids = append(ids, *id)
			}
		}
	}
	return ids
}

// neverSwept counts finished matches past the grace window that the pipeline has never attempted.
func neverSwept(matches []domain.Match) int {
	n := 0
	for _, m := range matches {
		if (m.HighlightVideoID == nil || *m.HighlightVideoID == "") && m.LastYouTubeCheck == nil {
			n++
		}
	}
	return n
}

func reportAudit(ctx context.Context, d *cycleDeps, a domain.HighlightAudit, repaired int) {
	alert := a.ShouldAlert(minLinkedPct) || a.NeverSwept > 0
	level, msg := "INFO", fmt.Sprintf("[DAILY_AUDIT] linked=%d missing=%d violations=%d repaired=%d never_swept=%d reach99=%.1f%%",
		a.Checked, a.Missing, len(a.Violations), repaired, a.NeverSwept, a.LinkedReachPct())
	if alert {
		level = "WARN"
	}
	d.logger.Info("[DAILY_AUDIT]", slog.Int("linked", a.Checked), slog.Int("missing", a.Missing),
		slog.Int("violations", len(a.Violations)), slog.Int("repaired", repaired), slog.Int("never_swept", a.NeverSwept),
		slog.Float64("reach99_pct", a.LinkedReachPct()), slog.String("rules", strings.Join(a.SortedRules(), ",")))
	meta := map[string]any{"linked": a.Checked, "missing": a.Missing, "never_swept": a.NeverSwept,
		"reach99_pct": a.LinkedReachPct(), "by_rule": a.ByRule, "by_competition": a.ByComp, "violations": firstViolations(a, 300)}
	if err := d.repo.SaveAuditEvent(ctx, level, "DAILY_AUDIT", msg, meta); err != nil {
		d.logger.Warn("[DAILY_AUDIT_WARN] persist", slog.String("err", err.Error()))
	}
	if alert && d.discord != nil {
		if err := d.discord.SendAlert(ctx, "Highlight pipeline audit needs attention", msg, true); err != nil {
			d.logger.Warn("[DAILY_AUDIT_WARN] discord", slog.String("err", err.Error()))
		}
	}
}

func firstViolations(a domain.HighlightAudit, limit int) []string {
	out := make([]string, 0, limit)
	for _, v := range a.Violations {
		if len(out) >= limit {
			break
		}
		out = append(out, fmt.Sprintf("match=%d comp=%s %s", v.MatchID, v.CompetitionID, v.Violation))
	}
	return out
}
