package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type excludedVideoProvider interface {
	GetExcludedVideoIDsForMatch(ctx context.Context, matchID int64) ([]string, error)
}

type highlightSlotResetter interface {
	ResetMatchHighlightSlots(ctx context.Context, matchID int64, clearPrimary, clearBackup bool, excludedIDs []string) error
}

// ResyncMatch forces full discovery for a reported match on the unified pipeline,
// clearing reported bad slots immediately while permanently excluding reported video IDs.
func (uc *FindHighlightUseCase) ResyncMatch(
	ctx context.Context,
	match domain.Match,
	excludedIDs []string,
) (*domain.MatchWaterfallTrace, error) {
	ctx = withoutPush(ctx)
	start := time.Now().UTC()
	trace := initWaterfallTrace(match, start)

	allExcluded := uc.resolveExcludedVideoIDs(ctx, match.ID, excludedIDs)
	clearPrimary, clearBackup := clearReportedSlots(ctx, uc.matchRepo, &match, allExcluded)

	candidates, err := uc.discoverAndEnrich(ctx, match, trace, start, true, allExcluded)
	if err != nil {
		trace.Outcome = "ERROR"
		trace.DurationMs = time.Since(start).Milliseconds()
		return trace, fmt.Errorf("resync discover candidates: %w", err)
	}

	trace.Candidates = candidates
	if len(candidates) == 0 {
		uc.logger.Info("[RESYNC_NO_CANDIDATES]", slog.Int64("match_id", match.ID), slog.Int("excluded", len(allExcluded)))
		return uc.handleResyncEmpty(ctx, match, clearPrimary, clearBackup, trace, start)
	}

	eval, err := uc.aiGateway.EvaluateCandidates(ctx, match, candidates)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return uc.handleResyncEmpty(ctx, match, clearPrimary, clearBackup, trace, start)
	}

	winningCand := findWinningCandidate(candidates, eval)
	return uc.handleEvaluation(ctx, match, eval, winningCand, candidates, trace, start)
}

func (uc *FindHighlightUseCase) resolveExcludedVideoIDs(
	ctx context.Context,
	matchID int64,
	extra []string,
) []string {
	seen := make(map[string]struct{}, len(extra)+4)
	var out []string
	for _, id := range extra {
		if id != "" {
			if _, ok := seen[id]; !ok {
				seen[id] = struct{}{}
				out = append(out, id)
			}
		}
	}
	if provider, ok := uc.matchRepo.(excludedVideoProvider); ok && matchID > 0 {
		if dbIDs, err := provider.GetExcludedVideoIDsForMatch(ctx, matchID); err == nil {
			for _, id := range dbIDs {
				if id != "" {
					if _, ok := seen[id]; !ok {
						seen[id] = struct{}{}
						out = append(out, id)
					}
				}
			}
		}
	}
	return out
}

func clearReportedSlots(
	ctx context.Context,
	repo any,
	match *domain.Match,
	excludedIDs []string,
) (clearPrimary bool, clearBackup bool) {
	if len(excludedIDs) == 0 {
		return false, false
	}
	excluded := make(map[string]struct{}, len(excludedIDs))
	for _, id := range excludedIDs {
		excluded[id] = struct{}{}
	}
	if match.HighlightVideoID != nil {
		if _, bad := excluded[*match.HighlightVideoID]; bad {
			clearPrimary = true
			match.HighlightVideoID = nil
			match.RegionInfo = nil
		}
	}
	if match.BackupHighlightVideoID != nil {
		if _, bad := excluded[*match.BackupHighlightVideoID]; bad {
			clearBackup = true
			match.BackupHighlightVideoID = nil
			match.BackupRegionInfo = nil
		}
	}
	match.HighlightVideos = withoutExcludedVideos(match.HighlightVideos, excluded)
	if resetter, ok := repo.(highlightSlotResetter); ok && !isShadowRepo(repo) {
		_ = resetter.ResetMatchHighlightSlots(ctx, match.ID, clearPrimary, clearBackup, excludedIDs)
	}
	return clearPrimary, clearBackup
}

func withoutExcludedVideos(videos []domain.VideoMetadata, excluded map[string]struct{}) []domain.VideoMetadata {
	if len(videos) == 0 {
		return videos
	}
	kept := make([]domain.VideoMetadata, 0, len(videos))
	for _, v := range videos {
		if _, bad := excluded[v.VideoID]; !bad {
			kept = append(kept, v)
		}
	}
	return kept
}

func isShadowRepo(_ any) bool { return false }

func (uc *FindHighlightUseCase) handleResyncEmpty(
	ctx context.Context,
	match domain.Match,
	clearPrimary, clearBackup bool,
	trace *domain.MatchWaterfallTrace,
	start time.Time,
) (*domain.MatchWaterfallTrace, error) {
	trace.DurationMs = time.Since(start).Milliseconds()
	if clearPrimary {
		trace.Outcome = "UNLINKED_RETRYING"
		if !uc.isShadowMode {
			retryReg := &domain.RegionInfo{Terminal: false, Status: "RESYNC_RETRYING", Reason: "Reported highlight unlinked; retrying"}
			_ = uc.matchRepo.UpdateMatchCheck(ctx, match.ID, retryReg)
			_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
		}
		return trace, nil
	}
	if clearBackup {
		trace.Outcome = "BACKUP_CLEARED"
		if !uc.isShadowMode {
			_ = uc.matchRepo.SaveWaterfallTrace(ctx, *trace)
		}
		return trace, nil
	}
	return uc.handleNotFound(ctx, match, trace, start)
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
