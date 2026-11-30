package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// FindHighlightUseCase coordinates discovery and evaluation of match highlights.
type FindHighlightUseCase struct {
	discovery    ports.HighlightDiscovery
	aiGateway    ports.AIGateway
	matchRepo    ports.MatchRepository
	fcmClient    ports.FCMClient
	logger       *slog.Logger
	isShadowMode bool
}

// NewFindHighlightUseCase instantiates the highlight search interactor.
func NewFindHighlightUseCase(
	discovery ports.HighlightDiscovery,
	ai ports.AIGateway,
	repo ports.MatchRepository,
	logger *slog.Logger,
	isShadow bool,
) *FindHighlightUseCase {
	if logger == nil {
		logger = slog.Default()
	}
	return &FindHighlightUseCase{
		discovery:    discovery,
		aiGateway:    ai,
		matchRepo:    repo,
		logger:       logger,
		isShadowMode: isShadow,
	}
}

// WithFCM sets the FCM client for topic-based alert dispatches.
func (uc *FindHighlightUseCase) WithFCM(fcmClient ports.FCMClient) *FindHighlightUseCase {
	uc.fcmClient = fcmClient
	return uc
}

// Execute discovers and evaluates highlight candidates for a finished match.
func (uc *FindHighlightUseCase) Execute(ctx context.Context, match domain.Match) (*domain.MatchWaterfallTrace, error) {
	start := time.Now().UTC()
	trace := initWaterfallTrace(match, start)
	if !uc.canProcessMatch(match, start) {
		trace.Outcome = "COOLDOWN_PROTECTED"
		trace.DurationMs = time.Since(start).Milliseconds()
		return trace, nil
	}

	candidates, err := uc.discoverAndEnrich(ctx, match, trace, start)
	if err != nil {
		trace.Outcome = "ERROR"
		trace.DurationMs = time.Since(start).Milliseconds()
		return trace, fmt.Errorf("discover candidates: %w", err)
	}
	trace.Candidates = candidates
	if len(candidates) == 0 {
		return uc.handleNotFound(ctx, match, trace, start)
	}

	eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, candidates)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return uc.handleNotFound(ctx, match, trace, start)
	}
	winningCand := findWinningCandidate(candidates, eval)
	return uc.handleEvaluation(ctx, match, eval, winningCand, candidates, trace, start)
}

func initWaterfallTrace(match domain.Match, start time.Time) *domain.MatchWaterfallTrace {
	return &domain.MatchWaterfallTrace{
		MatchID:     match.ID,
		HomeTeam:    match.HomeTeamName,
		AwayTeam:    match.AwayTeamName,
		Competition: match.CompetitionName,
		StartedAt:   start,
		Outcome:     "PENDING",
	}
}

func (uc *FindHighlightUseCase) canProcessMatch(match domain.Match, now time.Time) bool {
	if !match.NeedsHighlight() {
		return false
	}
	ok, _ := domain.ShouldCheckYouTubeForMatch(match, now)
	return ok
}

func (uc *FindHighlightUseCase) discoverAndEnrich(
	ctx context.Context,
	match domain.Match,
	trace *domain.MatchWaterfallTrace,
	start time.Time,
) ([]domain.VideoCandidate, error) {
	channels, _ := uc.matchRepo.GetMatchChannels(ctx, match)
	trace.ChannelsSearched = channels

	var channelTiers map[string]int
	if tp, ok := uc.matchRepo.(tieredChannelProvider); ok {
		channelTiers, _ = tp.GetMatchChannelTiers(ctx, match)
	}
	candidates, err := uc.discoverWithMode(ctx, match, channels, channelTiers, start)
	if err != nil {
		return nil, err
	}
	if len(candidates) > 0 {
		candidates, _ = uc.discovery.EnrichCandidateDetails(ctx, candidates)
		applyChannelTiers(candidates, channelTiers)
	}
	return candidates, nil
}

func (uc *FindHighlightUseCase) handleEvaluation(
	ctx context.Context,
	match domain.Match,
	eval *domain.CandidateEvaluation,
	cand domain.VideoCandidate,
	allCandidates []domain.VideoCandidate,
	trace *domain.MatchWaterfallTrace,
	start time.Time,
) (*domain.MatchWaterfallTrace, error) {
	if match.HighlightVideoID != nil && *match.HighlightVideoID != "" {
		better, reason := domain.IsBetterHighlight(cand, match)
		if !better {
			trace.Outcome = "RETAINED_SUPERIOR"
			trace.DurationMs = time.Since(start).Milliseconds()
			uc.logger.Info("[UPGRADE_REJECTED]", slog.Int64("match_id", match.ID), slog.String("reason", reason))
			match.BackupRegionInfo = uc.tryLinkComplementaryBackup(ctx, match, *match.HighlightVideoID, match.RegionInfo, allCandidates)
			return uc.retainCurrentHighlight(ctx, match, trace, start)
		}
	}

	setTraceLinked(trace, eval, cand, start)
	reg := buildLinkedRegionInfo(match, cand, start)
	if uc.isShadowMode {
		_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
		return trace, nil
	}

	videoMeta := buildVideoMetadata(eval.VideoID, cand, "PRIMARY", reg)
	if err := uc.matchRepo.UpdateMatchHighlight(ctx, match.ID, eval.VideoID, reg, videoMeta); err != nil {
		return trace, fmt.Errorf("link match highlight: %w", err)
	}
	uc.tryUpgradeWithBackup(ctx, match, eval.VideoID, reg, cand.Tier, allCandidates)
	uc.dispatchNotification(ctx, match, eval.VideoID, cand.Title)
	_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
	return trace, nil
}

func setTraceLinked(trace *domain.MatchWaterfallTrace, eval *domain.CandidateEvaluation, cand domain.VideoCandidate, start time.Time) {
	trace.LinkedVideoTitle = &cand.Title
	trace.LinkedVideoID = &eval.VideoID
	trace.GlobalWatchabilityPct = cand.WatchabilityPct
	trace.Outcome = "LINKED"
	trace.DurationMs = time.Since(start).Milliseconds()
}

func buildVideoMetadata(videoID string, cand domain.VideoCandidate, role string, reg *domain.RegionInfo) domain.VideoMetadata {
	return domain.VideoMetadata{
		VideoID:           videoID,
		Title:             cand.Title,
		Channel:           cand.ChannelHandle,
		ChannelHandle:     cand.ChannelHandle,
		Source:            cand.Source,
		Role:              role,
		IsWorldwide:       !domain.HasBlockedCountries(reg),
		YouTubeRegionInfo: reg,
	}
}

func (uc *FindHighlightUseCase) tryUpgradeWithBackup(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	reg *domain.RegionInfo,
	tier int,
	allCandidates []domain.VideoCandidate,
) {
	if !domain.HasBlockedCountries(reg) {
		return
	}
	updatedBackup := uc.tryLinkComplementaryBackup(ctx, match, primaryID, reg, allCandidates)
	if updatedBackup != nil && domain.CombinedWatchabilityPct(reg, updatedBackup) >= 99.9 && tier == 1 {
		reg.Terminal = true
		reg.Status = "OPTIMAL_LINKED"
		reg.Reason = "Combined Primary + Backup covers 100% of regions"
		_ = uc.matchRepo.UpdateMatchCheck(ctx, match.ID, reg)
	}
}

func (uc *FindHighlightUseCase) retainCurrentHighlight(
	ctx context.Context,
	match domain.Match,
	trace *domain.MatchWaterfallTrace,
	start time.Time,
) (*domain.MatchWaterfallTrace, error) {
	sweepCount := nextSweepCount(match.RegionInfo)
	reg := match.RegionInfo
	if reg == nil {
		reg = &domain.RegionInfo{}
	}
	reg.SweepCount = sweepCount
	if exhausted, reason := domain.CheckMatchTargetMarketCutoff(match, start, sweepCount); exhausted {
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
	reg := &domain.RegionInfo{
		SweepCount:      sweepCount,
		WatchabilityPct: cand.WatchabilityPct,
		Allowed:         cand.AllowedCountries,
		Blocked:         cand.BlockedCountries,
		Tier:            cand.Tier,
		DurationSeconds: cand.DurationSeconds,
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
