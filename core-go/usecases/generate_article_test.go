package usecases

import (
	"context"
	"io"
	"log/slog"
	"strings"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type stubArticleRepo struct {
	lastAt   time.Time
	matches  []domain.Match
	existing map[string]bool
	inserted []domain.EditorialArticle
}

func (s *stubArticleRepo) GetRecentHighProfileMatches(context.Context, int) ([]domain.Match, error) {
	return s.matches, nil
}
func (s *stubArticleRepo) ArticleSlugExists(_ context.Context, slug string) (bool, error) {
	return s.existing[slug], nil
}
func (s *stubArticleRepo) LastGeneratedArticleTime(context.Context) (time.Time, error) {
	return s.lastAt, nil
}
func (s *stubArticleRepo) InsertEditorialArticle(_ context.Context, a domain.EditorialArticle) error {
	s.inserted = append(s.inserted, a)
	return nil
}

type stubSynth struct {
	wordCount int
}

func (s *stubSynth) SynthesizeTacticalArticle(_ context.Context, m domain.Match) (*domain.EditorialArticle, error) {
	words := make([]string, s.wordCount)
	for i := range words {
		words[i] = "pressing"
	}
	return &domain.EditorialArticle{
		Slug:                 domain.BuildEditorialSlug(m),
		Title:                "Tactical Breakdown: " + m.HomeTeamName + " vs " + m.AwayTeamName,
		Subtitle:             "Positional rotations and rest-defense",
		Excerpt:              "Deep tactical dossier.",
		Category:             m.CompetitionName,
		RelatedLeague:        m.CompetitionName,
		KeyTacticalTakeaways: []string{"A", "B", "C"},
		Content:              []string{strings.Join(words, " ")},
		Status:               "published",
		Source:               "ai_tactical_lab",
	}, nil
}

func TestGenerateEditorialArticleUseCase(t *testing.T) {
	now := time.Date(2026, 11, 29, 5, 0, 0, 0, time.UTC)
	match := domain.Match{
		ID:              101,
		CompetitionName: "Champions League",
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Real Madrid",
		UTCDate:         now.Add(-24 * time.Hour),
	}

	tests := []struct {
		name          string
		lastAt        time.Time
		synthWords    int
		wantPublished bool
		wantErr       bool
	}{
		{
			name:          "skips within 84-hour cooldown window",
			lastAt:        now.Add(-24 * time.Hour),
			synthWords:    900,
			wantPublished: false,
			wantErr:       false,
		},
		{
			name:          "rejects generated article below 800-word quality gate",
			lastAt:        now.Add(-96 * time.Hour),
			synthWords:    450,
			wantPublished: false,
			wantErr:       true,
		},
		{
			name:          "publishes valid 900-word tactical dossier",
			lastAt:        now.Add(-96 * time.Hour),
			synthWords:    900,
			wantPublished: true,
			wantErr:       false,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			repo := &stubArticleRepo{lastAt: tc.lastAt, matches: []domain.Match{match}, existing: map[string]bool{}}
			uc := NewGenerateEditorialArticleUseCase(repo, &stubSynth{wordCount: tc.synthWords}, slog.New(slog.NewTextHandler(io.Discard, nil)))
			published, err := uc.Execute(context.Background(), now)
			if (err != nil) != tc.wantErr {
				t.Fatalf("Execute() err = %v, wantErr = %v", err, tc.wantErr)
			}
			if published != tc.wantPublished {
				t.Fatalf("published = %v, want %v", published, tc.wantPublished)
			}
		})
	}
}
