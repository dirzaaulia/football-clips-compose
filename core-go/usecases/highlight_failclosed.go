package usecases

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type duplicateVideoChecker interface {
	IsVideoLinkedToOtherMatch(ctx context.Context, videoID string, matchID int64) (bool, error)
}

// dropUnenriched removes candidates that were not verified by videos.list (fail-closed).
func dropUnenriched(cands []domain.VideoCandidate) []domain.VideoCandidate {
	out := make([]domain.VideoCandidate, 0, len(cands))
	for _, c := range cands {
		if c.DetailsEnriched && c.DurationSeconds > 0 {
			out = append(out, c)
		}
	}
	return out
}

// dropLinkedElsewhere enforces the 1 video_id = 1 match invariant when the repository supports it.
func (uc *FindHighlightUseCase) dropLinkedElsewhere(
	ctx context.Context,
	matchID int64,
	cands []domain.VideoCandidate,
) []domain.VideoCandidate {
	checker, ok := uc.matchRepo.(duplicateVideoChecker)
	if !ok || len(cands) == 0 {
		return cands
	}
	out := make([]domain.VideoCandidate, 0, len(cands))
	for _, c := range cands {
		dup, err := checker.IsVideoLinkedToOtherMatch(ctx, c.VideoID, matchID)
		if err != nil || dup {
			continue
		}
		out = append(out, c)
	}
	return out
}
