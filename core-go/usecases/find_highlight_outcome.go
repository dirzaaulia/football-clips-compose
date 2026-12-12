package usecases

import (
	"context"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func (uc *FindHighlightUseCase) retainCurrentHighlight(
	ctx context.Context,
	match domain.Match,
	trace *domain.MatchWaterfallTrace,
	start time.Time,
	extraRegions ...[]*domain.RegionInfo,
) (*domain.MatchWaterfallTrace, error) {
	sweepCount := nextSweepCount(match.RegionInfo)
	reg := match.RegionInfo
	if reg == nil {
		reg = &domain.RegionInfo{}
	}
	reg.SweepCount = sweepCount
	regions := collectExistingRegions(reg, match.BackupRegionInfo, match.HighlightVideos)
	if len(extraRegions) > 0 && len(extraRegions[0]) > 0 {
		regions = extraRegions[0]
	}
	if hasAnyEmbeddableRegion(regions) && domain.CombinedVideosWatchabilityPct(regions) >= 99.9 {
		reg.Terminal = true
		reg.Status = "OPTIMAL_LINKED"
		reg.Reason = "Combined Primary + Backup covers 100% of regions"
	} else if exhausted, reason := domain.CheckMatchTargetMarketCutoff(match, start, sweepCount); exhausted {
		reg.TargetMarketExhausted = true
		reg.Terminal = true
		reg.Reason = reason
	}
	_ = uc.matchRepo.UpdateMatchCheck(ctx, match.ID, reg)
	_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
	return trace, nil
}

func nextSweepCount(reg *domain.RegionInfo) int {
	if reg == nil {
		return 1
	}
	return reg.SweepCount + 1
}

func buildLinkedRegionInfo(match domain.Match, cand domain.VideoCandidate, start time.Time) *domain.RegionInfo {
	sweepCount := nextSweepCount(match.RegionInfo)
	emb := cand.IsEmbeddable
	reg := &domain.RegionInfo{
		SweepCount:      sweepCount,
		WatchabilityPct: cand.WatchabilityPct,
		Allowed:         cand.AllowedCountries,
		Blocked:         cand.BlockedCountries,
		Tier:            cand.Tier,
		DurationSeconds: cand.DurationSeconds,
		Embeddable:      &emb,
	}
	if domain.IsOptimalHighlight(cand) {
		reg.Terminal = true
		reg.Status = "OPTIMAL_LINKED"
		reg.Reason = "Optimal Tier 1 highlight with >=99% worldwide reach secured"
		return reg
	}
	if exhausted, reason := domain.CheckMatchTargetMarketCutoff(match, start, sweepCount); exhausted {
		reg.TargetMarketExhausted = true
		reg.Terminal = true
		reg.Reason = reason
	}
	return reg
}

func (uc *FindHighlightUseCase) dispatchNotification(ctx context.Context, match domain.Match, videoID, title string) {
	if uc.fcmClient == nil {
		return
	}
	_ = uc.fcmClient.NotifyHighlightLinked(ctx, match, videoID, title, derefTeamID(match.HomeTeamID), derefTeamID(match.AwayTeamID))
}

func (uc *FindHighlightUseCase) filterPlayableEmbeds(
	ctx context.Context,
	candidates []domain.VideoCandidate,
) []domain.VideoCandidate {
	if uc.embedProbe == nil || len(candidates) == 0 {
		return candidates
	}
	results := uc.probeUniqueEmbeds(ctx, candidates)
	for i := range candidates {
		if candidates[i].IsEmbeddable {
			if ok, exists := results[candidates[i].VideoID]; exists && !ok {
				candidates[i].IsEmbeddable = false
			}
		}
	}
	return candidates
}

func (uc *FindHighlightUseCase) probeUniqueEmbeds(ctx context.Context, candidates []domain.VideoCandidate) map[string]bool {
	results := make(map[string]bool)
	var mu sync.Mutex
	sem := make(chan struct{}, 4)
	var wg sync.WaitGroup
	for _, c := range candidates {
		if !c.IsEmbeddable {
			continue
		}
		mu.Lock()
		_, seen := results[c.VideoID]
		if !seen {
			results[c.VideoID] = true
		}
		mu.Unlock()
		if seen {
			continue
		}
		wg.Add(1)
		go func(vid string) {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				return
			}
			ok := uc.embedProbe.IsEmbedPagePlayable(ctx, vid)
			mu.Lock()
			results[vid] = ok
			mu.Unlock()
		}(c.VideoID)
	}
	wg.Wait()
	return results
}

func (uc *FindHighlightUseCase) handleNotFound(
	ctx context.Context,
	match domain.Match,
	trace *domain.MatchWaterfallTrace,
	start time.Time,
) (*domain.MatchWaterfallTrace, error) {
	trace.Outcome = "NOT_FOUND"
	trace.DurationMs = time.Since(start).Milliseconds()
	sweepCount := nextSweepCount(match.RegionInfo)

	if uc.isShadowMode {
		_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
		return trace, nil
	}
	if exhausted, reason := domain.IsBacklogSafeExhausted(match, start, sweepCount); exhausted {
		if match.HighlightVideoID != nil && *match.HighlightVideoID != "" {
			trace.Outcome = "RETAINED_SUPERIOR"
			return uc.retainCurrentHighlight(ctx, match, trace, start)
		}
		trace.Outcome = "UNAVAILABLE"
		_ = uc.matchRepo.MarkMatchUnavailable(ctx, match.ID, reason, match.RegionInfo)
	} else {
		reg := match.RegionInfo
		if reg == nil {
			reg = &domain.RegionInfo{}
		}
		reg.SweepCount = sweepCount
		_ = uc.matchRepo.UpdateMatchCheck(ctx, match.ID, reg)
	}
	_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
	return trace, nil
}
