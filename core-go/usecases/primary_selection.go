package usecases

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const maxPrimaryAIChecks = 5

// selectPrimary verifies candidates one by one, widest coverage first, so a single rejected video never
// hides the remaining valid ones. It returns a nil evaluation and the last reason when none passes.
func (uc *FindHighlightUseCase) selectPrimary(
	ctx context.Context,
	match domain.Match,
	candidates []domain.VideoCandidate,
) (*domain.CandidateEvaluation, domain.VideoCandidate, string) {
	reason, checks := rejectionReason(nil), 0
	ranked := domain.RankPrimary(candidates)
	for i := range ranked {
		if rule := uc.gateViolation(match, ranked[i], "PRIMARY"); rule != "" {
			reason = "REJECTED_VALIDATION:" + rule
			continue
		}
		if checks >= maxPrimaryAIChecks {
			break
		}
		checks++
		eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, ranked[i:i+1])
		if err == nil && eval != nil && eval.Verdict == "ACCEPTED" {
			return eval, findWinningCandidate(ranked[i:i+1], eval), ""
		}
		reason = rejectionReason(err)
	}
	return nil, domain.VideoCandidate{}, reason
}

// demoteOldPrimary moves a replaced primary into the backup column when it complements the new one better
// than the current backup does.
func (uc *FindHighlightUseCase) demoteOldPrimary(
	ctx context.Context,
	match domain.Match,
	newID string,
	newReg *domain.RegionInfo,
) domain.Match {
	replacer, ok := uc.matchRepo.(backupReplacer)
	if !ok || !domain.ShouldDemotePrimary(match, newID, newReg) {
		return match
	}
	oldID, oldReg := *match.HighlightVideoID, match.RegionInfo
	meta := domain.VideoMetadata{VideoID: oldID, Role: "BACKUP", YouTubeRegionInfo: oldReg}
	if err := replacer.ReplaceMatchBackupHighlight(ctx, match.ID, oldID, oldReg, meta); err != nil {
		uc.logger.Warn("[BACKUP_DEMOTE_FAILED]", slog.Int64("match_id", match.ID), slog.String("err", err.Error()))
		return match
	}
	match.BackupHighlightVideoID, match.BackupRegionInfo = &oldID, oldReg
	uc.logger.Info("[BACKUP_DEMOTED]", slog.Int64("match_id", match.ID), slog.String("backup_id", oldID))
	return match
}

// upgradeVerdict applies the upgrade rules and refuses a swap that would cover fewer countries.
func upgradeVerdict(match domain.Match, cand domain.VideoCandidate) (bool, string) {
	better, reason := domain.IsBetterHighlight(cand, match)
	if better && domain.LowersPairCoverage(match, cand) {
		return false, "Primary plus backup would cover fewer countries"
	}
	return better, reason
}

// notifyFirstLink pushes only for a match's first highlight: an upgrade must not notify followers again.
func (uc *FindHighlightUseCase) notifyFirstLink(ctx context.Context, match domain.Match, videoID, title string) {
	if match.HighlightVideoID != nil && *match.HighlightVideoID != "" {
		return
	}
	uc.dispatchNotification(ctx, match, videoID, title)
}
