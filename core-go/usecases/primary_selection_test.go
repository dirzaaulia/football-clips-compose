package usecases

import (
	"context"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type rejectFirstAI struct{ seen []string }

func (a *rejectFirstAI) EvaluateCandidates(
	_ context.Context,
	_ domain.Match,
	candidates []domain.VideoCandidate,
) (*domain.CandidateEvaluation, error) {
	a.seen = append(a.seen, candidates[0].VideoID)
	verdict := "ACCEPTED"
	if len(a.seen) == 1 {
		verdict = "REJECTED"
	}
	return &domain.CandidateEvaluation{VideoID: candidates[0].VideoID, Verdict: verdict}, nil
}

func TestSelectPrimaryTriesNextCandidateAfterRejection(t *testing.T) {
	ai := &rejectFirstAI{}
	uc := NewFindHighlightUseCase(nil, ai, nil, nil, true)
	eval, cand, reason := uc.selectPrimary(context.Background(), domain.Match{}, []domain.VideoCandidate{
		{VideoID: "sky", Title: "Match Highlights", AllowedCountries: []string{"GB"}, Tier: 1, DurationSeconds: 180, DetailsEnriched: true},
		{VideoID: "club", Title: "Match Highlights", IsEmbeddable: true, Tier: 1, DurationSeconds: 180, DetailsEnriched: true},
	})
	if eval == nil || cand.VideoID != "sky" || reason != "" {
		t.Fatalf("got cand %q reason %q", cand.VideoID, reason)
	}
	if len(ai.seen) != 2 || ai.seen[0] != "club" {
		t.Fatalf("widest coverage must be verified first, got %v", ai.seen)
	}
}

func (a *rejectFirstAI) IsCircuitOpen() bool { return false }
