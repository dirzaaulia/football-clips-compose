package usecases

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type backupReplacer interface {
	ReplaceMatchBackupHighlight(
		ctx context.Context,
		matchID int64,
		backupVideoID string,
		backupReg *domain.RegionInfo,
		backupMeta domain.VideoMetadata,
	) error
}

// pairGainThreshold is the minimum country-coverage gain (percentage points) that justifies swapping a linked backup.
const pairGainThreshold = 0.5

// tryUpgradeBackupPair swaps the linked backup for a better official candidate when primary + new backup covers
// clearly more countries (or the same countries with an embeddable video replacing a non-embeddable one).
// Only the primary/backup columns drive the player, so the best PAIR must live there.
func (uc *FindHighlightUseCase) tryUpgradeBackupPair(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	primaryReg *domain.RegionInfo,
	candidates []domain.VideoCandidate,
) (*domain.RegionInfo, bool) {
	replacer, ok := uc.matchRepo.(backupReplacer)
	if !ok || uc.isShadowMode || primaryReg == nil || match.BackupRegionInfo == nil ||
		match.BackupHighlightVideoID == nil || *match.BackupHighlightVideoID == "" {
		return match.BackupRegionInfo, false
	}
	current := domain.CombinedWatchabilityPct(primaryReg, match.BackupRegionInfo)
	ranked := domain.RankComplementary([]*domain.RegionInfo{primaryReg}, excludeVideo(candidates, primaryID), true)
	for _, cand := range ranked {
		if !pairImproves(primaryReg, match.BackupRegionInfo, current, cand) {
			continue
		}
		best := uc.selectBestBackup(ctx, match, []domain.VideoCandidate{cand})
		if best == nil || uc.gateViolation(match, *best, "BACKUP") != "" {
			continue
		}
		reg := buildCandidateRegion(*best)
		meta := buildVideoMetadata(best.VideoID, *best, "BACKUP", reg)
		if err := replacer.ReplaceMatchBackupHighlight(ctx, match.ID, best.VideoID, reg, meta); err != nil {
			uc.logger.Warn("[BACKUP_PAIR_UPGRADE_FAILED]", slog.Int64("match_id", match.ID), slog.String("err", err.Error()))
			return match.BackupRegionInfo, false
		}
		uc.logger.Info("[BACKUP_PAIR_UPGRADED]", slog.Int64("match_id", match.ID),
			slog.String("old_backup", *match.BackupHighlightVideoID), slog.String("new_backup", best.VideoID),
			slog.Float64("pair_before", current), slog.Float64("pair_after", domain.CombinedWatchabilityPct(primaryReg, reg)))
		return reg, true
	}
	return match.BackupRegionInfo, false
}

func pairImproves(primary, oldBackup *domain.RegionInfo, current float64, cand domain.VideoCandidate) bool {
	next := domain.CombinedWatchabilityPct(primary, buildCandidateRegion(cand))
	if next > current+pairGainThreshold {
		return true
	}
	oldEmbeds := oldBackup.Embeddable != nil && *oldBackup.Embeddable
	return next >= current && cand.IsEmbeddable && !oldEmbeds && !hasAnyEmbeddableRegion([]*domain.RegionInfo{primary})
}

func excludeVideo(cands []domain.VideoCandidate, id string) []domain.VideoCandidate {
	out := make([]domain.VideoCandidate, 0, len(cands))
	for _, c := range cands {
		if c.VideoID != id {
			out = append(out, c)
		}
	}
	return out
}
