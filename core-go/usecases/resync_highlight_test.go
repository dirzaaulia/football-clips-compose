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
	updatedBackup  string
	broadcasterMap map[string][]string
	excludedIDs    []string
	resetCalled    bool
	resetPrimary   bool
	resetBackup    bool
	lastCheckReg   *domain.RegionInfo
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
func (s *stubMatchRepo) UpdateMatchCheck(_ context.Context, _ int64, reg *domain.RegionInfo) error {
	s.lastCheckReg = reg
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
func (s *stubMatchRepo) GetMatchChannelAllowedCountries(context.Context, domain.Match) (map[string][]string, error) {
	return s.broadcasterMap, nil
}
func (s *stubMatchRepo) GetExcludedVideoIDsForMatch(context.Context, int64) ([]string, error) {
	return s.excludedIDs, nil
}
func (s *stubMatchRepo) ResetMatchHighlightSlots(_ context.Context, _ int64, clearPrimary, clearBackup bool, _ []string) error {
	s.resetCalled = true
	s.resetPrimary = clearPrimary
	s.resetBackup = clearBackup
	return nil
}
func (s *stubMatchRepo) UpdateMatchBackupHighlight(_ context.Context, _ int64, backupVideoID string, _ *domain.RegionInfo, _ domain.VideoMetadata) error {
	s.updatedBackup = backupVideoID
	return nil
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

func TestResyncMatch_AppliesBroadcasterCountriesAndPairsBackupTo100WW(t *testing.T) {
	chUS := "ch-us"
	chUK := "ch-uk"
	disc := &stubDiscovery{
		candidates: []domain.VideoCandidate{
			{VideoID: "usVid", ChannelID: &chUS, Title: "Arsenal vs Chelsea Highlights", Tier: 1, IsEmbeddable: true},
			{VideoID: "rowVid", ChannelID: &chUK, Title: "Arsenal vs Chelsea Extended", BlockedCountries: []string{"US"}, Tier: 2, IsEmbeddable: true},
		},
	}
	repo := &stubMatchRepo{
		broadcasterMap: map[string][]string{
			"ch-us": {"US"},
		},
	}
	uc := NewFindHighlightUseCase(disc, &stubAIGateway{}, repo, nil, false)
	trace, err := uc.ResyncMatch(context.Background(), domain.Match{
		ID: 9010, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", Season: 2026, Status: "FINISHED",
	}, []string{"badOldVid"})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if repo.updatedVideoID != "rowVid" || repo.updatedBackup != "usVid" {
		t.Fatalf("expected primary=rowVid & backup=usVid, got primary=%s backup=%s", repo.updatedVideoID, repo.updatedBackup)
	}
	if trace.GlobalWatchabilityPct < 99.9 {
		t.Fatalf("expected 100%% combined WW after backup pairing, got %.1f", trace.GlobalWatchabilityPct)
	}
}

func TestResyncMatch_ClearsReportedSlotWhenNoReplacementFound(t *testing.T) {
	badVid := "badVid"
	disc := &stubDiscovery{
		candidates: []domain.VideoCandidate{
			{VideoID: "badVid", Title: "Wrong Match", WatchabilityPct: 100, Tier: 1},
		},
	}
	repo := &stubMatchRepo{}
	uc := NewFindHighlightUseCase(disc, &stubAIGateway{}, repo, nil, false)
	trace, err := uc.ResyncMatch(context.Background(), domain.Match{
		ID: 9011, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", Season: 2026, Status: "FINISHED", HighlightVideoID: &badVid,
	}, []string{"badVid"})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !repo.resetCalled || !repo.resetPrimary {
		t.Fatalf("expected ResetMatchHighlightSlots(clearPrimary=true), got called=%v primary=%v", repo.resetCalled, repo.resetPrimary)
	}
	if trace.Outcome != "UNLINKED_RETRYING" {
		t.Fatalf("expected UNLINKED_RETRYING, got %s", trace.Outcome)
	}
}

func TestExecute_ExcludesReportedVideosInRegularSweep(t *testing.T) {
	disc := &stubDiscovery{
		candidates: []domain.VideoCandidate{
			{VideoID: "badVid", Title: "Wrong Match", WatchabilityPct: 100, Tier: 1},
			{VideoID: "goodVid", Title: "Arsenal vs Chelsea Official Highlights", WatchabilityPct: 100, Tier: 1},
		},
	}
	ai := &stubAIGateway{}
	repo := &stubMatchRepo{excludedIDs: []string{"badVid"}}
	uc := NewFindHighlightUseCase(disc, ai, repo, nil, false)

	trace, err := uc.Execute(context.Background(), domain.Match{
		ID: 9012, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", Season: 2026, Status: "FINISHED",
		UTCDate: time.Now().Add(-3 * time.Hour),
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if trace.LinkedVideoID == nil || *trace.LinkedVideoID != "goodVid" {
		t.Fatalf("expected goodVid, got %+v", trace)
	}
	if len(ai.receivedIDs) != 1 || ai.receivedIDs[0] != "goodVid" {
		t.Fatalf("expected badVid excluded on regular Execute sweep, got %v", ai.receivedIDs)
	}
}
