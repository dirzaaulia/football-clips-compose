package daemon

import (
	"context"
	"log/slog"
	"os"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const (
	maxAuditRepairs = 300
	// maxVerdictsPerAudit keeps one audit under the daily free video-hours of the verifier.
	maxVerdictsPerAudit = 40
)

// repairAudit fixes what the audit proved wrong on the active season only: videos that break the criteria are
// unlinked (the pipeline re-searches them), duplicates are dropped and highlight_videos is re-synced.
// Disabled with AUDIT_AUTOREPAIR=false. Archive seasons are never touched (SQL guard + active-only audit scope).
func repairAudit(ctx context.Context, d *cycleDeps, a domain.HighlightAudit, matches []domain.Match, facts map[string]domain.VideoFact) int {
	if os.Getenv("AUDIT_AUTOREPAIR") == "false" {
		return 0
	}
	byID := make(map[int64]domain.Match, len(matches))
	for _, m := range matches {
		byID[m.ID] = m
	}
	repaired, asked := 0, 0
	for _, av := range a.Violations {
		if repaired >= maxAuditRepairs {
			break
		}
		if needsVerdict(av.Violation.Rule) {
			if asked >= maxVerdictsPerAudit {
				continue
			}
			asked++
		}
		if repairOne(ctx, d, byID[av.MatchID], av.Violation, facts) {
			repaired++
		}
	}
	if repaired > 0 && d.purge != nil {
		d.purge.PurgeMatchesCache(ctx)
	}
	return repaired
}

func repairJSONMissing(ctx context.Context, d *cycleDeps, matchID int64, videoID string, isPrimary bool, facts map[string]domain.VideoFact) error {
	f, ok := facts[videoID]
	if !ok {
		return nil
	}
	role := "BACKUP"
	if isPrimary {
		role = "PRIMARY"
	}
	return d.repo.EnsureHighlightVideoEntry(ctx, matchID, domain.VideoMetadata{
		VideoID: videoID, Title: f.Title, Channel: f.ChannelTitle, ChannelHandle: f.ChannelTitle,
		Source: "AUDIT", Role: role,
	})
}

func repairOne(ctx context.Context, d *cycleDeps, m domain.Match, v domain.Violation, facts map[string]domain.VideoFact) bool {
	isPrimary := m.HighlightVideoID != nil && *m.HighlightVideoID == v.VideoID
	isBackup := m.BackupHighlightVideoID != nil && *m.BackupHighlightVideoID == v.VideoID
	var err error
	switch v.Rule {
	case domain.RuleJSONMissing:
		if (!isPrimary && !isBackup) || facts[v.VideoID].Title == "" {
			if _, ok := facts[v.VideoID]; !ok || (!isPrimary && !isBackup) {
				return false
			}
		}
		err = repairJSONMissing(ctx, d, m.ID, v.VideoID, isPrimary, facts)
	case domain.RulePrimaryIsBackup:
		err = d.repo.ClearDeadMatchVideos(ctx, m.ID, false, true)
	case domain.RuleNeedsVerdict, domain.RuleNoEvidence:
		if (!isPrimary && !isBackup) || !auditVerdictBlocks(ctx, d, m, v.VideoID) {
			return false
		}
		err = d.repo.ClearDeadMatchVideos(ctx, m.ID, isPrimary, isBackup)
	case domain.RuleNotOfficial, domain.RulePublishedTooEarly, domain.RuleBadDuration, domain.RuleNonFootball, domain.RuleTeamMismatch,
		domain.RuleVerdict, domain.RuleShortForm, domain.RuleScoreMismatch, domain.RuleRoundup:
		if !isPrimary && !isBackup {
			return false
		}
		err = d.repo.ClearDeadMatchVideos(ctx, m.ID, isPrimary, isBackup)
	default:
		return false
	}
	if err != nil {
		d.logger.Warn("[AUDIT_REPAIR_FAILED]", slog.Int64("match_id", m.ID), slog.String("rule", v.Rule), slog.String("err", err.Error()))
		return false
	}
	d.logger.Info("[AUDIT_REPAIRED]", slog.Int64("match_id", m.ID), slog.String("rule", v.Rule), slog.String("video_id", v.VideoID))
	return true
}

func needsVerdict(rule string) bool { return rule == domain.RuleNeedsVerdict || rule == domain.RuleNoEvidence }

// auditVerdictBlocks asks the verifier about a link the title rules cannot judge. The link is cut only when the
// models agree it is not a full highlight; quota, doubt or an unwatchable video keep the link for the next audit.
func auditVerdictBlocks(ctx context.Context, d *cycleDeps, m domain.Match, videoID string) bool {
	kind, ok := d.hlUC.VerdictKind(ctx, m, videoID)
	return ok && kind != domain.VerdictFullHighlight
}
