package usecases

import (
	"context"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type stubDiscovery struct {
	candidates []domain.VideoCandidate
}

func (s *stubDiscovery) DiscoverCandidates(context.Context, domain.Match, []string) ([]domain.VideoCandidate, error) {
	return s.candidates, nil
}
func (s *stubDiscovery) EnrichCandidateDetails(_ context.Context, cands []domain.VideoCandidate) ([]domain.VideoCandidate, error) {
	return cands, nil
}
func (s *stubDiscovery) GetRemainingQuota() int { return 50000 }

type stubAIGateway struct {
	receivedIDs []string
}

func (s *stubAIGateway) IsCircuitOpen() bool { return false }

func (s *stubAIGateway) EvaluateCandidates(_ context.Context, _ domain.Match, cands []domain.VideoCandidate) (*domain.CandidateEvaluation, error) {
	for _, c := range cands {
		s.receivedIDs = append(s.receivedIDs, c.VideoID)
	}
	if len(cands) == 0 {
		return &domain.CandidateEvaluation{Verdict: "REJECTED"}, nil
	}
	return &domain.CandidateEvaluation{
		VideoID: cands[0].VideoID,
		Verdict: "ACCEPTED",
		Score:   95,
	}, nil
}

type stubMatchRepo struct {
	updatedMatchID int64
	updatedVideoID string
}

func (s *stubMatchRepo) GetMatchesForSync(context.Context, time.Time, time.Time) ([]domain.Match, error) {
	return nil, nil
}
func (s *stubMatchRepo) UpsertMatches(context.Context, []domain.Match) error { return nil }
func (s *stubMatchRepo) GetPendingHighlights(context.Context, int) ([]domain.Match, error) {
	return nil, nil
}
func (s *stubMatchRepo) UpdateMatchHighlight(_ context.Context, matchID int64, videoID string, _ *domain.RegionInfo, _ ...domain.VideoMetadata) error {
	s.updatedMatchID = matchID
	s.updatedVideoID = videoID
	return nil
}
func (s *stubMatchRepo) UpdateMatchCheck(context.Context, int64, *domain.RegionInfo) error {
	return nil
}
func (s *stubMatchRepo) MarkMatchUnavailable(context.Context, int64, string, *domain.RegionInfo) error {
	return nil
}
func (s *stubMatchRepo) SaveWaterfallTrace(context.Context, domain.MatchWaterfallTrace) error {
	return nil
}
func (s *stubMatchRepo) GetMatchChannels(context.Context, domain.Match) ([]string, error) {
	return []string{"@Arsenal"}, nil
}
func (s *stubMatchRepo) GetActiveCompetitionIDs(context.Context) ([]string, error) {
	return nil, nil
}

func TestResyncMatch_AllowsArchiveHighlightRepair(t *testing.T) {
	disc := &stubDiscovery{
		candidates: []domain.VideoCandidate{
			{VideoID: "goodArchiveVid", Title: "PSG vs Arsenal Highlights", WatchabilityPct: 100, Tier: 1},
		},
	}
	uc := NewFindHighlightUseCase(disc, &stubAIGateway{}, &stubMatchRepo{}, nil, false)
	trace, err := uc.ResyncMatch(context.Background(), domain.Match{
		ID: 401862897, HomeTeamName: "Paris Saint-Germain", AwayTeamName: "Arsenal", Season: 2025, Status: "FINISHED",
	}, []string{"gjBpOOmtClw"})
	if err != nil {
		t.Fatalf("expected archive highlight repair to succeed, got %v", err)
	}
	if trace == nil || trace.LinkedVideoID == nil || *trace.LinkedVideoID != "goodArchiveVid" {
		t.Fatalf("expected goodArchiveVid linked, got %+v", trace)
	}
}

func TestResyncMatch_ExcludesReportedVideoAndReplacesHighlight(t *testing.T) {
	disc := &stubDiscovery{
		candidates: []domain.VideoCandidate{
			{VideoID: "badVid", Title: "Wrong Match", WatchabilityPct: 100, Tier: 1},
			{VideoID: "goodVid", Title: "Arsenal vs Chelsea Highlights", WatchabilityPct: 100, Tier: 1},
		},
	}
	ai := &stubAIGateway{}
	repo := &stubMatchRepo{}
	uc := NewFindHighlightUseCase(disc, ai, repo, nil, false)

	oldVid := "badVid"
	match := domain.Match{
		ID:               9001,
		HomeTeamName:     "Arsenal",
		AwayTeamName:     "Chelsea",
		Season:           2026,
		Status:           "FINISHED",
		HighlightVideoID: &oldVid,
	}

	trace, err := uc.ResyncMatch(context.Background(), match, []string{"badVid"})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if trace.Outcome != "LINKED" || trace.LinkedVideoID == nil || *trace.LinkedVideoID != "goodVid" {
		t.Fatalf("expected LINKED goodVid, got outcome=%s video=%v", trace.Outcome, trace.LinkedVideoID)
	}
	if len(ai.receivedIDs) != 1 || ai.receivedIDs[0] != "goodVid" {
		t.Fatalf("expected badVid excluded before AI eval, got %v", ai.receivedIDs)
	}
	if repo.updatedMatchID != 9001 || repo.updatedVideoID != "goodVid" {
		t.Fatalf("expected repo updated to goodVid, got match=%d video=%s", repo.updatedMatchID, repo.updatedVideoID)
	}
}
