package usecases

import (
	"context"
	"errors"
	"log/slog"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type stubMatchLookup struct{ match *domain.Match }

func (s *stubMatchLookup) GetMatchByID(_ context.Context, _ int64) (*domain.Match, error) {
	return s.match, nil
}

type stubTacticsProvider struct{ raw *domain.RawTacticsInput }

func (s *stubTacticsProvider) FetchRawTactics(
	_ context.Context,
	matchID int64,
	compCode string,
	_ string,
	_ bool,
	_ *domain.Match,
) (*domain.RawTacticsInput, error) {
	cp := *s.raw
	cp.MatchID = matchID
	cp.CompetitionCode = compCode
	return &cp, nil
}

type failingBriefGen struct{}

func (failingBriefGen) SynthesizeTacticalBrief(_ context.Context, _ domain.MatchTactics) (*domain.AiTacticalBrief, error) {
	return nil, errors.New("ai gateway busy")
}

func TestGetMatchTacticsUseCase_DeterministicFallback(t *testing.T) {
	v12, v5 := 12.0, 5.0
	uc := NewGetMatchTacticsUseCase(
		&stubMatchLookup{match: &domain.Match{ID: 401879255, CompetitionID: "PL", Status: "FINISHED"}},
		&stubTacticsProvider{raw: &domain.RawTacticsInput{
			Status:   "FINISHED",
			HomeTeam: domain.TacticsTeamMeta{Name: "Arsenal", Color: "#EF0107", Score: 2},
			AwayTeam: domain.TacticsTeamMeta{Name: "Chelsea", Color: "#034694", Score: 1},
			TeamStats: []domain.RawTeamStat{
				{Key: "totalShots", Label: "Shots", HomeDisplay: "12", AwayDisplay: "5", HomeValue: &v12, AwayValue: &v5},
				{Key: "possessionPct", Label: "Possession", HomeDisplay: "58%", AwayDisplay: "42%"},
			},
		}},
		failingBriefGen{},
		slog.Default(),
	)

	res, err := uc.Execute(context.Background(), 401879255, "", "")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if res.CompetitionCode != "PL" || res.DataTier != domain.Tier2Boxscore {
		t.Fatalf("expected PL TIER_2_BOXSCORE, got %s %s", res.CompetitionCode, res.DataTier)
	}
	if res.AiTacticalBrief.Source != "deterministic_grounded" {
		t.Fatalf("expected deterministic_grounded fallback brief, got %s", res.AiTacticalBrief.Source)
	}
}
