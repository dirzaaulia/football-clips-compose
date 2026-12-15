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

func (uc *FindHighlightUseCase) tryLinkComplementaryBackup(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	primaryReg *domain.RegionInfo,
	candidates []domain.VideoCandidate,
) ([]*domain.RegionInfo, *domain.RegionInfo) {
	existing := collectExistingRegions(primaryReg, match.BackupRegionInfo, match.HighlightVideos)
	firstBackup := match.BackupRegionInfo
	if primaryReg == nil || uc.isShadowMode {
		return existing, firstBackup
	}
	updater, ok := uc.matchRepo.(backupHighlightUpdater)
	if !ok {
		return existing, firstBackup
	}

	for step := 0; step < 3; step++ {
		needGeo := domain.CombinedVideosWatchabilityPct(existing) < 99.9
		needEmbed := !hasAnyEmbeddableRegion(existing)
		if !needGeo && !needEmbed {
			break
		}
		complementary := collectComplementaryForSet(match, primaryID, existing, candidates, needEmbed)
		if len(complementary) == 0 {
			break
		}
		bestBackup := uc.selectBestBackup(ctx, match, complementary)
		if bestBackup == nil {
			break
		}
		linkedReg := uc.persistBackupHighlight(ctx, updater, match, primaryID, primaryReg, *bestBackup)
		if firstBackup == nil {
			firstBackup = linkedReg
		}
		existing = append(existing, linkedReg)
	}
	return existing, firstBackup
}

func hasAnyEmbeddableRegion(regions []*domain.RegionInfo) bool {
	for _, r := range regions {
		if r != nil && r.Embeddable != nil && *r.Embeddable {
			return true
		}
	}
	return false
}

func collectExistingRegions(primary, backup *domain.RegionInfo, videos []domain.VideoMetadata) []*domain.RegionInfo {
	out := []*domain.RegionInfo{primary}
	if backup != nil {
		out = append(out, backup)
	}
	for _, v := range videos {
		if v.YouTubeRegionInfo != nil {
			out = append(out, v.YouTubeRegionInfo)
		}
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
	var embeddable, fallback []domain.VideoCandidate
	for _, c := range candidates {
		if c.VideoID == "" || c.VideoID == primaryID || c.Tier == 0 {
			continue
		}
		if match.BackupHighlightVideoID != nil && c.VideoID == *match.BackupHighlightVideoID {
			continue
		}
		cReg := buildCandidateRegion(c)
		addsCoverage := domain.CountNewlyCoveredAcrossSet(existing, cReg) > 0
		addsEmbed := needEmbed && c.IsEmbeddable
		if !addsCoverage && !addsEmbed {
			continue
		}
		if c.IsEmbeddable {
			embeddable = append(embeddable, c)
		} else if addsCoverage {
			fallback = append(fallback, c)
		}
	}
	if len(embeddable) > 0 {
		return embeddable
	}
	return fallback
}

func (uc *FindHighlightUseCase) selectBestBackup(
	ctx context.Context,
	match domain.Match,
	complementary []domain.VideoCandidate,
) *domain.VideoCandidate {
	eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, complementary)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return nil
	}
	for i := range complementary {
		if complementary[i].VideoID == eval.VideoID {
			return &complementary[i]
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
	if match.HighlightVideoID != nil && *match.HighlightVideoID != "" && !match.HasGeoDeficit() && !match.HasEmbedDeficit() {
		if rssDisc, ok := uc.discovery.(rssOnlyDiscoverer); ok {
			return rssDisc.DiscoverRSSOnly(ctx, match, filterTier1Channels(channels, tiers))
		}
	}
	return uc.discovery.DiscoverCandidates(ctx, match, channels)
}

var _ ports.MatchRepository = (ports.MatchRepository)(nil)
