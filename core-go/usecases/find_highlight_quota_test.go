package usecases_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

type quotaExhaustedDiscovery struct{}

func (quotaExhaustedDiscovery) DiscoverCandidates(
	_ context.Context,
	_ domain.Match,
	_ []string,
) ([]domain.VideoCandidate, error) {
	return []domain.VideoCandidate{
		{VideoID: "Bok8A8zRau0", Title: "Chelsea 0-2 Aston Villa | HIGHLIGHTS", Tier: 1},
	}, nil
}

func (quotaExhaustedDiscovery) EnrichCandidateDetails(
	_ context.Context,
	_ []domain.VideoCandidate,
) ([]domain.VideoCandidate, error) {
	return nil, domain.ErrQuotaExhausted
}

func (quotaExhaustedDiscovery) GetRemainingQuota() int { return 0 }

func TestFindHighlightQuotaExhaustedDoesNotMarkNotFound(t *testing.T) {
	match := domain.Match{
		ID:           401879202,
		Status:       "FINISHED",
		HomeTeamName: "Chelsea",
		AwayTeamName: "Aston Villa",
		UTCDate:      time.Now().UTC().Add(-4 * time.Hour),
	}
	repo := &mockMatchRepo{}
	uc := usecases.NewFindHighlightUseCase(quotaExhaustedDiscovery{}, &mockAIGateway{}, repo, nil, false)

	trace, err := uc.Execute(context.Background(), match)
	if !errors.Is(err, domain.ErrQuotaExhausted) {
		t.Fatalf("expected ErrQuotaExhausted, got %v", err)
	}
	if trace.Outcome != "QUOTA_EXHAUSTED" || trace.Reason != "QUOTA_EXHAUSTED" {
		t.Fatalf("expected QUOTA_EXHAUSTED trace, got outcome=%s reason=%s", trace.Outcome, trace.Reason)
	}
}
