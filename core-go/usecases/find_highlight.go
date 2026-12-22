package usecases

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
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
	embedProbe   ports.ShortsProbe
	verifier     ports.VideoVerifier
	verdicts     ports.VerdictStore
	unwatchable  sync.Map // video ids the verifier cannot open, not asked again until restart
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

// WithEmbedProbe sets a lightweight YouTube /embed/ probe to filter unplayable partner videos.
func (uc *FindHighlightUseCase) WithEmbedProbe(probe ports.ShortsProbe) *FindHighlightUseCase {
	uc.embedProbe = probe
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

	candidates, err := uc.discoverAndEnrich(ctx, match, trace, start, false, nil)
	if err != nil {
		trace.DurationMs = time.Since(start).Milliseconds()
		if errors.Is(err, domain.ErrQuotaExhausted) {
			trace.Outcome, trace.Reason = "QUOTA_EXHAUSTED", "QUOTA_EXHAUSTED"
			return trace, err
		}
		trace.Outcome = "ERROR"
		return trace, fmt.Errorf("discover candidates: %w", err)
	}
	trace.Candidates = candidates
	if len(candidates) == 0 {
		trace.Reason = "NO_CANDIDATES"
		return uc.handleNotFound(ctx, match, trace, start)
	}

	eval, winningCand, reason := uc.selectPrimary(ctx, match, candidates)
	if eval == nil {
		trace.Reason = reason
		uc.logRejection(match, trace)
		return uc.handleNotFound(ctx, match, trace, start)
	}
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
	forceFullDiscovery bool,
	extraExcluded []string,
) ([]domain.VideoCandidate, error) {
	channels, err := uc.matchRepo.GetMatchChannels(ctx, match)
	if err != nil {
		return nil, fmt.Errorf("load match channels: %w", err)
	}
	trace.ChannelsSearched = channels

	var channelTiers map[string]int
	if tp, ok := uc.matchRepo.(tieredChannelProvider); ok {
		channelTiers, _ = tp.GetMatchChannelTiers(ctx, match)
	}
	candidates, err := uc.gatherCandidates(ctx, match, channels, channelTiers, start, forceFullDiscovery)
	if err != nil {
		return nil, err
	}
	if len(candidates) > 0 {
		enriched, enrichErr := uc.discovery.EnrichCandidateDetails(ctx, candidates)
		if enrichErr != nil {
			if errors.Is(enrichErr, domain.ErrQuotaExhausted) {
				return nil, enrichErr
			}
			uc.logger.Warn("[ENRICH_FAIL_CLOSED]", slog.Int64("match_id", match.ID), slog.String("err", enrichErr.Error()))
			return nil, fmt.Errorf("enrich candidates fail-closed: %w", enrichErr)
		}
		candidates = dropUnenriched(enriched)
		applyChannelTiers(candidates, channelTiers)
		candidates = uc.filterPlayableEmbeds(ctx, candidates)
		candidates = uc.VerifyCandidates(ctx, match, candidates)
		candidates = uc.dropLinkedElsewhere(ctx, match.ID, candidates)
	}
	allExcluded := uc.resolveExcludedVideoIDs(ctx, match.ID, extraExcluded)
	return filterExcludedCandidates(candidates, allExcluded), nil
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
		better, reason := upgradeVerdict(match, cand)
		if !better {
			trace.Outcome = "RETAINED_SUPERIOR"
			trace.DurationMs = time.Since(start).Milliseconds()
			uc.logger.Info("[UPGRADE_REJECTED]", slog.Int64("match_id", match.ID), slog.String("reason", reason))
			allRegions, backupReg := uc.tryLinkComplementaryBackup(ctx, match, *match.HighlightVideoID, match.RegionInfo, allCandidates)
			match.BackupRegionInfo = backupReg
			return uc.retainCurrentHighlight(ctx, match, trace, start, allRegions)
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
	match = uc.demoteOldPrimary(ctx, match, eval.VideoID, reg)
	uc.tryUpgradeWithBackup(ctx, match, eval.VideoID, reg, cand.Tier, allCandidates, trace)
	trace.DurationMs = time.Since(start).Milliseconds()
	uc.notifyFirstLink(ctx, match, eval.VideoID, cand.Title)
	_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
	return trace, nil
}

func (uc *FindHighlightUseCase) tryUpgradeWithBackup(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	reg *domain.RegionInfo,
	tier int,
	allCandidates []domain.VideoCandidate,
	trace *domain.MatchWaterfallTrace,
) {
	needsBackup := domain.HasBlockedCountries(reg) || (reg != nil && reg.Embeddable != nil && !*reg.Embeddable)
	if !needsBackup {
		return
	}
	allRegions, firstBackup := uc.tryLinkComplementaryBackup(ctx, match, primaryID, reg, allCandidates)
	combinedWW := domain.CombinedVideosWatchabilityPct(allRegions)
	if trace != nil && combinedWW > trace.GlobalWatchabilityPct {
		trace.GlobalWatchabilityPct = combinedWW
	}
	if firstBackup != nil && combinedWW >= 99.9 {
		reg.Terminal = true
		reg.Status = "OPTIMAL_LINKED"
		reg.Reason = "Combined Primary + Backup covers 100% of regions"
		_ = uc.matchRepo.UpdateMatchCheck(ctx, match.ID, reg)
	}
}
