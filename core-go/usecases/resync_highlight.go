package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ResyncMatch forces a fresh highlight discovery for a reported match, bypassing cooldowns
// and excluding previously reported bad video IDs. Guards immutable archive seasons (< 2026).
func (uc *FindHighlightUseCase) ResyncMatch(
	ctx context.Context,
	match domain.Match,
	excludedIDs []string,
) (*domain.MatchWaterfallTrace, error) {
	if domain.IsArchiveSeason(match.Season) {
		return nil, fmt.Errorf("archive immutability: season %d is read-only", match.Season)
	}

	start := time.Now().UTC()
	trace := newWaterfallTrace(match, start)

	candidates, err := uc.discoverFilteredCandidates(ctx, match, excludedIDs, trace)
	if err != nil {
		trace.Outcome = "ERROR"
		trace.DurationMs = time.Since(start).Milliseconds()
		return trace, err
	}

	trace.Candidates = candidates
	if len(candidates) == 0 {
		uc.logger.Info("[RESYNC_NO_CANDIDATES]", slog.Int64("match_id", match.ID), slog.Int("excluded", len(excludedIDs)))
		return uc.handleNotFound(ctx, match, trace, start)
	}

	eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, candidates)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return uc.handleNotFound(ctx, match, trace, start)
	}

	winningCand := findWinningCandidate(candidates, eval)
	// Clear existing reported bad highlight and prior terminal state so replacement evaluates cleanly.
	match.HighlightVideoID = nil
	match.RegionInfo = nil
	return uc.handleEvaluation(ctx, match, eval, winningCand, candidates, trace, start)
}

func newWaterfallTrace(match domain.Match, start time.Time) *domain.MatchWaterfallTrace {
	return &domain.MatchWaterfallTrace{
		MatchID:     match.ID,
		HomeTeam:    match.HomeTeamName,
		AwayTeam:    match.AwayTeamName,
		Competition: match.CompetitionName,
		StartedAt:   start,
		Outcome:     "PENDING",
	}
}

func (uc *FindHighlightUseCase) discoverFilteredCandidates(
	ctx context.Context,
	match domain.Match,
	excludedIDs []string,
	trace *domain.MatchWaterfallTrace,
) ([]domain.VideoCandidate, error) {
	channels, _ := uc.matchRepo.GetMatchChannels(ctx, match)
	trace.ChannelsSearched = channels

	var channelTiers map[string]int
	if tp, ok := uc.matchRepo.(tieredChannelProvider); ok {
		channelTiers, _ = tp.GetMatchChannelTiers(ctx, match)
	}
	candidates, err := uc.discovery.DiscoverCandidates(ctx, match, channels)
	if err != nil {
		return nil, fmt.Errorf("discover candidates: %w", err)
	}
	if len(candidates) > 0 {
		candidates, _ = uc.discovery.EnrichCandidateDetails(ctx, candidates)
		applyChannelTiers(candidates, channelTiers)
		candidates = uc.filterPlayableEmbeds(ctx, candidates)
	}
	return filterExcludedCandidates(candidates, excludedIDs), nil
}

func filterExcludedCandidates(candidates []domain.VideoCandidate, excludedIDs []string) []domain.VideoCandidate {
	if len(excludedIDs) == 0 {
		return candidates
	}
	excluded := make(map[string]struct{}, len(excludedIDs))
	for _, id := range excludedIDs {
		if id != "" {
			excluded[id] = struct{}{}
		}
	}
	filtered := make([]domain.VideoCandidate, 0, len(candidates))
	for _, c := range candidates {
		if _, skip := excluded[c.VideoID]; !skip {
			filtered = append(filtered, c)
		}
	}
	return filtered
}

func findWinningCandidate(candidates []domain.VideoCandidate, eval *domain.CandidateEvaluation) domain.VideoCandidate {
	for _, c := range candidates {
		if c.VideoID == eval.VideoID {
			eval.Source = c.Source
			return c
		}
	}
	return domain.VideoCandidate{}
}
