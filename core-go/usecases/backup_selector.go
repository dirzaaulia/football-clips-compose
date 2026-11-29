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
		backupMeta map[string]any,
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
	return &domain.RegionInfo{
		Allowed:         cand.AllowedCountries,
		Blocked:         cand.BlockedCountries,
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
) *domain.RegionInfo {
	if primaryReg == nil || !domain.HasBlockedCountries(primaryReg) || uc.isShadowMode {
		return match.BackupRegionInfo
	}
	updater, ok := uc.matchRepo.(backupHighlightUpdater)
	if !ok {
		return match.BackupRegionInfo
	}

	currCombined := domain.CombinedWatchabilityPct(primaryReg, match.BackupRegionInfo)
	var complementary []domain.VideoCandidate
	for _, c := range candidates {
		if c.VideoID == "" || c.VideoID == primaryID {
			continue
		}
		if match.BackupHighlightVideoID != nil && c.VideoID == *match.BackupHighlightVideoID {
			continue
		}
		cReg := buildCandidateRegion(c)
		if domain.CountNewlyCoveredCountries(primaryReg, cReg) <= 0 {
			continue
		}
		if domain.CombinedWatchabilityPct(primaryReg, cReg) <= currCombined+0.1 {
			continue
		}
		complementary = append(complementary, c)
	}
	if len(complementary) == 0 {
		return match.BackupRegionInfo
	}

	eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, complementary)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return match.BackupRegionInfo
	}

	var bestBackup *domain.VideoCandidate
	for i := range complementary {
		if complementary[i].VideoID == eval.VideoID {
			bestBackup = &complementary[i]
			break
		}
	}
	if bestBackup == nil {
		return match.BackupRegionInfo
	}

	backupReg := buildCandidateRegion(*bestBackup)
	backupMeta := map[string]any{
		"video_id":            bestBackup.VideoID,
		"title":               bestBackup.Title,
		"channel":             bestBackup.ChannelHandle,
		"channel_handle":      bestBackup.ChannelHandle,
		"source":              bestBackup.Source,
		"role":                "BACKUP",
		"is_worldwide":        !domain.HasBlockedCountries(backupReg),
		"youtube_region_info": backupReg,
	}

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
