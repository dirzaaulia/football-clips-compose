package usecases_test

import (
	"context"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

func TestFindHighlightReplayEdgeCases(t *testing.T) {
	ctx := context.Background()
	now := time.Now().UTC()

	t.Run("cooldown protection blocks premature youtube recheck", func(t *testing.T) {
		recentCheck := now.Add(-2 * time.Minute)
		match := domain.Match{
			ID:               5001,
			Status:           "FINISHED",
			HomeTeamName:     "Inter",
			AwayTeamName:     "Milan",
			UTCDate:          now.Add(-3 * time.Hour),
			LastYouTubeCheck: &recentCheck,
			RegionInfo:       &domain.RegionInfo{SweepCount: 1},
		}
		uc := usecases.NewFindHighlightUseCase(&mockDiscovery{}, &mockAIGateway{}, &mockMatchRepo{}, nil, false)
		trace, err := uc.Execute(ctx, match)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if trace.Outcome != "COOLDOWN_PROTECTED" {
			t.Fatalf("expected COOLDOWN_PROTECTED, got %s", trace.Outcome)
		}
	})

	t.Run("empty candidates triggers NOT_FOUND within window", func(t *testing.T) {
		match := domain.Match{
			ID:           5002,
			Status:       "FINISHED",
			HomeTeamName: "Barcelona",
			AwayTeamName: "Sevilla",
			UTCDate:      now.Add(-45 * time.Minute),
		}
		uc := usecases.NewFindHighlightUseCase(&mockDiscovery{}, &mockAIGateway{}, &mockMatchRepo{}, nil, false)
		trace, err := uc.Execute(ctx, match)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if trace.Outcome != "NOT_FOUND" {
			t.Fatalf("expected NOT_FOUND, got %s", trace.Outcome)
		}
	})

	t.Run("ai rejection returns NOT_FOUND without panicking", func(t *testing.T) {
		match := domain.Match{
			ID:           5003,
			Status:       "FINISHED",
			HomeTeamName: "Napoli",
			AwayTeamName: "Lazio",
			UTCDate:      now.Add(-60 * time.Minute),
		}
		cands := []domain.VideoCandidate{{VideoID: "bad1", Title: "Training Ground Preview"}}
		eval := &domain.CandidateEvaluation{VideoID: "bad1", Verdict: "REJECTED", Score: 20, Evaluator: "DETERMINISTIC"}
		uc := usecases.NewFindHighlightUseCase(&mockDiscovery{candidates: cands}, &mockAIGateway{evaluation: eval}, &mockMatchRepo{}, nil, false)
		trace, err := uc.Execute(ctx, match)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if trace.Outcome != "NOT_FOUND" {
			t.Fatalf("expected NOT_FOUND after rejection, got %s", trace.Outcome)
		}
	})
}
