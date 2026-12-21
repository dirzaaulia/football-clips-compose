package usecases

import (
	"context"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type altRepo struct {
	stubMatchRepo
	added []domain.VideoMetadata
}

func (r *altRepo) AddAlternateHighlights(_ context.Context, _ int64, alts []domain.VideoMetadata) error {
	r.added = append(r.added, alts...)
	return nil
}

func regional(id string, prefix string, n int) domain.VideoCandidate {
	codes := make([]string, 0, n)
	for i := 0; i < n; i++ {
		codes = append(codes, prefix+string(rune('A'+i/26))+string(rune('A'+i%26)))
	}
	return domain.VideoCandidate{
		VideoID: id, Title: "Arsenal vs Chelsea Highlights", Tier: 2, IsEmbeddable: true, AllowedCountries: codes,
		DurationSeconds: 180, DetailsEnriched: true,
	}
}

func TestLinkAlternatesAddsRegionalVideosWithoutTouchingPair(t *testing.T) {
	repo := &altRepo{}
	uc := NewFindHighlightUseCase(nil, &stubAIGateway{}, repo, nil, false)
	match := domain.Match{ID: 7, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea"}
	primary := &domain.RegionInfo{Allowed: []string{"GB", "IE"}}
	cands := []domain.VideoCandidate{regional("spain", "e", 20), regional("japan", "j", 30), regional("tiny", "t", 2)}
	uc.linkAlternates(context.Background(), match, "primary", primary, nil, cands)
	if len(repo.added) != 2 || repo.added[0].VideoID != "japan" || repo.added[0].Role != "ALTERNATE" {
		t.Fatalf("got %+v", repo.added)
	}
	if repo.updatedVideoID != "" || repo.updatedBackup != "" {
		t.Fatal("alternates must never rewrite primary or backup")
	}
}

func TestLinkAlternatesSkipsShadowMode(t *testing.T) {
	repo := &altRepo{}
	uc := NewFindHighlightUseCase(nil, &stubAIGateway{}, repo, nil, true)
	uc.linkAlternates(context.Background(), domain.Match{}, "p", &domain.RegionInfo{}, nil, []domain.VideoCandidate{regional("a", "a", 30)})
	if len(repo.added) != 0 {
		t.Fatal("shadow mode must not write")
	}
}
