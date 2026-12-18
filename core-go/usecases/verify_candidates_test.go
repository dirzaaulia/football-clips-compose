package usecases

import (
	"context"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type stubVerifier struct {
	verdict domain.VideoVerdict
	err     error
	calls   int
}

func (s *stubVerifier) Verify(context.Context, domain.Match, string) (domain.VideoVerdict, error) {
	s.calls++
	return s.verdict, s.err
}

type memStore map[string]domain.VideoVerdict

func (m memStore) GetVerdict(_ context.Context, id string) (domain.VideoVerdict, bool, error) {
	v, ok := m[id]
	return v, ok, nil
}

func (m memStore) SaveVerdict(_ context.Context, id string, v domain.VideoVerdict) error {
	m[id] = v
	return nil
}

func clubMatch() domain.Match {
	h, a := 2, 1
	return domain.Match{HomeTeamName: "Granada", AwayTeamName: "Athletic Club", HomeScore: &h, AwayScore: &a}
}

func clubUpload() domain.VideoCandidate {
	return domain.VideoCandidate{VideoID: "v1", Title: "Robert Navarro", DurationSeconds: 104, ChannelHandle: "Granada CF", Tier: 1}
}

func TestVerifierRejectsClipAndIsAskedOnce(t *testing.T) {
	stub := &stubVerifier{verdict: domain.VideoVerdict{Kind: domain.VerdictPress}}
	store := memStore{}
	uc := NewFindHighlightUseCase(nil, nil, nil, nil, true).WithVerifier(stub, store)
	for i := 0; i < 2; i++ {
		out := uc.VerifyCandidates(context.Background(), clubMatch(), []domain.VideoCandidate{clubUpload()})
		if len(EligibleCandidates(clubMatch(), out, "PRIMARY")) != 0 {
			t.Fatal("a press video must not be eligible")
		}
	}
	if stub.calls != 1 {
		t.Fatalf("video must be judged once, got %d calls", stub.calls)
	}
}

func TestVerifierAcceptsFullHighlightAndClubWithoutVerdictStaysOut(t *testing.T) {
	stub := &stubVerifier{verdict: domain.VideoVerdict{Kind: domain.VerdictFullHighlight, GoalsShown: 3}}
	uc := NewFindHighlightUseCase(nil, nil, nil, nil, true).WithVerifier(stub, memStore{})
	out := uc.VerifyCandidates(context.Background(), clubMatch(), []domain.VideoCandidate{clubUpload()})
	if len(EligibleCandidates(clubMatch(), out, "PRIMARY")) != 1 {
		t.Fatal("a full highlight verdict must make the club upload eligible")
	}
	busy := &stubVerifier{err: ports.ErrVerifierBusy}
	uc = NewFindHighlightUseCase(nil, nil, nil, nil, true).WithVerifier(busy, memStore{})
	out = uc.VerifyCandidates(context.Background(), clubMatch(), []domain.VideoCandidate{clubUpload()})
	if len(EligibleCandidates(clubMatch(), out, "PRIMARY")) != 0 {
		t.Fatal("without a verdict a club upload with no highlight word must stay out")
	}
}

func TestFullHighlightShowingOneGoalIsAClip(t *testing.T) {
	v := domain.VideoVerdict{Kind: domain.VerdictFullHighlight, GoalsShown: 1}
	if got := v.FinalKind(clubMatch()); got != domain.VerdictSingleClip {
		t.Fatalf("got %s", got)
	}
}
