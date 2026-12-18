package usecases

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type tieredChannelProvider interface {
	GetMatchChannelTiers(ctx context.Context, match domain.Match) (map[string]int, error)
}

type rssOnlyDiscoverer interface {
	DiscoverRSSOnly(ctx context.Context, match domain.Match, channelIDs []string) ([]domain.VideoCandidate, error)
}

type backupHighlightUpdater interface {
	UpdateMatchBackupHighlight(
		ctx context.Context,
		matchID int64,
		backupVideoID string,
		backupReg *domain.RegionInfo,
		backupMeta domain.VideoMetadata,
	) error
}

func applyChannelTiers(candidates []domain.VideoCandidate, tiers map[string]int) {
	if len(tiers) == 0 {
		return
	}
	for i := range candidates {
		if candidates[i].Tier > 0 || candidates[i].ChannelID == nil {
			continue
		}
		if t, ok := tiers[*candidates[i].ChannelID]; ok {
			candidates[i].Tier = t
		}
	}
}

func filterTier1Channels(channels []string, tiers map[string]int) []string {
	if len(tiers) == 0 {
		return channels
	}
	var tier1 []string
	for _, cid := range channels {
		if tiers[cid] == 1 {
			tier1 = append(tier1, cid)
		}
	}
	if len(tier1) == 0 {
		return channels
	}
	return tier1
}

func buildCandidateRegion(cand domain.VideoCandidate) *domain.RegionInfo {
	emb := cand.IsEmbeddable
	return &domain.RegionInfo{
		Allowed:         cand.AllowedCountries,
		Blocked:         cand.BlockedCountries,
		Embeddable:      &emb,
		WatchabilityPct: cand.WatchabilityPct,
		Tier:            cand.Tier,
		DurationSeconds: cand.DurationSeconds,
	}
}

// tryLinkComplementaryBackup keeps the PAIR (primary + backup column) as strong as possible: it swaps in a better
// backup when the pair improves and fills an empty backup column with the best complementary official candidate.
// Coverage is computed over the pair only, because only those two columns reach the player.
func (uc *FindHighlightUseCase) tryLinkComplementaryBackup(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	primaryReg *domain.RegionInfo,
	candidates []domain.VideoCandidate,
) ([]*domain.RegionInfo, *domain.RegionInfo) {
	backupReg := match.BackupRegionInfo
	if primaryReg == nil || uc.isShadowMode {
		return collectExistingRegions(primaryReg, backupReg), backupReg
	}
	if upgraded, ok := uc.tryUpgradeBackupPair(ctx, match, primaryID, primaryReg, candidates); ok {
		backupReg = upgraded
		match.BackupRegionInfo = upgraded
	}
	existing := collectExistingRegions(primaryReg, backupReg)
	if backupReg == nil {
		if linked := uc.linkFirstBackup(ctx, match, primaryID, primaryReg, existing, candidates); linked != nil {
			backupReg = linked
			existing = append(existing, linked)
		}
	}
	uc.linkAlternates(ctx, match, primaryID, primaryReg, backupReg, candidates)
	return existing, backupReg
}

// linkFirstBackup links the best AI-accepted complementary candidate into the empty backup column.
func (uc *FindHighlightUseCase) linkFirstBackup(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	primaryReg *domain.RegionInfo,
	existing []*domain.RegionInfo,
	candidates []domain.VideoCandidate,
) *domain.RegionInfo {
	updater, ok := uc.matchRepo.(backupHighlightUpdater)
	needGeo := domain.CombinedVideosWatchabilityPct(existing) < 99.9
	needEmbed := !hasAnyEmbeddableRegion(existing)
	if !ok || (!needGeo && !needEmbed) {
		return nil
	}
	complementary := collectComplementaryForSet(match, primaryID, existing, candidates, needEmbed)
	best := uc.selectBestBackup(ctx, match, complementary)
	if best == nil {
		return nil
	}
	return uc.persistBackupHighlight(ctx, updater, match, primaryID, primaryReg, *best)
}

func hasAnyEmbeddableRegion(regions []*domain.RegionInfo) bool {
	for _, r := range regions {
		if r != nil && r.Embeddable != nil && *r.Embeddable {
			return true
		}
	}
	return false
}

// collectExistingRegions returns the regions of the two columns that reach the player.
func collectExistingRegions(primary, backup *domain.RegionInfo) []*domain.RegionInfo {
	out := []*domain.RegionInfo{primary}
	if backup != nil {
		out = append(out, backup)
	}
	return out
}

func collectComplementaryForSet(
	match domain.Match,
	primaryID string,
	existing []*domain.RegionInfo,
	candidates []domain.VideoCandidate,
	needEmbed bool,
) []domain.VideoCandidate {
	eligible := make([]domain.VideoCandidate, 0, len(candidates))
	for _, c := range candidates {
		if c.VideoID == primaryID {
			continue
		}
		if match.BackupHighlightVideoID != nil && c.VideoID == *match.BackupHighlightVideoID {
			continue
		}
		eligible = append(eligible, c)
	}
	return domain.RankComplementary(existing, EligibleCandidates(match, eligible, "BACKUP"), needEmbed)
}

// selectBestBackup walks the ranked complementary candidates (best added coverage first) and returns
// the first one the AI gateway accepts as the same match, so the best verified pair is linked.
func (uc *FindHighlightUseCase) selectBestBackup(
	ctx context.Context,
	match domain.Match,
	ranked []domain.VideoCandidate,
) *domain.VideoCandidate {
	const maxAIChecks = 6
	for i := range ranked {
		if i >= maxAIChecks {
			break
		}
		eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, ranked[i:i+1])
		if err == nil && eval != nil && eval.Verdict == "ACCEPTED" {
			return &ranked[i]
		}
	}
	return nil
}

func (uc *FindHighlightUseCase) persistBackupHighlight(
	ctx context.Context,
	updater backupHighlightUpdater,
	match domain.Match,
	primaryID string,
	primaryReg *domain.RegionInfo,
	bestBackup domain.VideoCandidate,
) *domain.RegionInfo {
	if rule := uc.gateViolation(match, bestBackup, "BACKUP"); rule != "" {
		return match.BackupRegionInfo
	}
	backupReg := buildCandidateRegion(bestBackup)
	backupMeta := buildVideoMetadata(bestBackup.VideoID, bestBackup, "BACKUP", backupReg)
	if err := updater.UpdateMatchBackupHighlight(ctx, match.ID, bestBackup.VideoID, backupReg, backupMeta); err != nil {
		uc.logger.Warn("[BACKUP_LINK_FAILED]", slog.Int64("match_id", match.ID), slog.String("err", err.Error()))
		return match.BackupRegionInfo
	}
	uc.logger.Info("[BACKUP_LINKED]",
		slog.Int64("match_id", match.ID),
		slog.String("primary_id", primaryID),
		slog.String("backup_id", bestBackup.VideoID),
		slog.Float64("combined_ww", domain.CombinedWatchabilityPct(primaryReg, backupReg)),
	)
	return backupReg
}

func (uc *FindHighlightUseCase) discoverWithMode(
	ctx context.Context,
	match domain.Match,
	channels []string,
	tiers map[string]int,
	now interface{ IsZero() bool },
) ([]domain.VideoCandidate, error) {
	_ = now
	if match.HighlightVideoID != nil && *match.HighlightVideoID != "" && !match.HasGeoDeficit() {
		if rssDisc, ok := uc.discovery.(rssOnlyDiscoverer); ok {
			return rssDisc.DiscoverRSSOnly(ctx, match, filterTier1Channels(channels, tiers))
		}
	}
	return uc.discovery.DiscoverCandidates(ctx, match, channels)
}

var _ ports.MatchRepository = (ports.MatchRepository)(nil)
