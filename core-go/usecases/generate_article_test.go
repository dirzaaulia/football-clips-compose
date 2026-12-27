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

type stubArticleTacticsProvider struct {
	raw *domain.RawTacticsInput
	err error
}

func (s *stubArticleTacticsProvider) FetchRawTactics(context.Context, int64, string, string, bool, *domain.Match) (*domain.RawTacticsInput, error) {
	return s.raw, s.err
}

type stubSynth struct {
	wordCount int
	calls     int
}

func (s *stubSynth) SynthesizeMatchReport(_ context.Context, m domain.Match, _ domain.MatchFactSheet) (*domain.EditorialArticle, error) {
	s.calls++
	words := make([]string, s.wordCount)
	for i := range words {
		words[i] = "football"
	}
	return &domain.EditorialArticle{
		Slug:                 domain.BuildEditorialSlug(m),
		Title:                "Match Report: " + m.HomeTeamName + " 2-1 " + m.AwayTeamName,
		Subtitle:             "Key moments and match recap",
		Excerpt:              "Bukayo Saka scored as Arsenal edged past Real Madrid.",
		Category:             "Match Report",
		RelatedLeague:        m.CompetitionName,
		KeyTacticalTakeaways: []string{"A", "B", "C"},
		Content:              []string{strings.Join(words, " ")},
		Status:               "published",
		Source:               "automated_match_report",
	}, nil
}

func TestGenerateEditorialArticleUseCase(t *testing.T) {
	now := time.Date(2026, 12, 21, 5, 0, 0, 0, time.UTC)
	hs, as := 2, 1
	match := domain.Match{
		ID:              101,
		CompetitionID:   "CL",
		CompetitionName: "Champions League",
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Real Madrid",
		HomeScore:       &hs,
		AwayScore:       &as,
		UTCDate:         now.Add(-24 * time.Hour),
	}
	groundedRaw := &domain.RawTacticsInput{
		MatchID: 101,
		HomeTeam: domain.TacticsTeamMeta{
			ID: "1", Name: "Arsenal", Score: 2,
		},
		AwayTeam: domain.TacticsTeamMeta{
			ID: "2", Name: "Real Madrid", Score: 1,
		},
		TeamStats: []domain.RawTeamStat{{Key: "possessionPct", Label: "Possession", HomeDisplay: "54%", AwayDisplay: "46%"}},
		Plays: []domain.RawPlayItem{
			{ID: "e1", Sequence: 1, Period: 1, Side: "home", TypeCode: "goal", TypeText: "Goal", PlayerName: "Bukayo Saka", Clock: "18'", Minute: 18, Text: "Goal! Bukayo Saka scores."},
		},
	}

	tests := []struct {
		name          string
		lastAt        time.Time
		raw           *domain.RawTacticsInput
		synthWords    int
		wantPublished bool
		wantErr       bool
		wantCalls     int
	}{
		{
			name:          "skips within 12-hour cooldown window",
			lastAt:        now.Add(-6 * time.Hour),
			raw:           groundedRaw,
			synthWords:    820,
			wantPublished: false,
			wantCalls:     0,
		},
		{
			name:          "skips ungrounded match without calling synthesizer",
			lastAt:        now.Add(-24 * time.Hour),
			raw:           &domain.RawTacticsInput{MatchID: 101},
			synthWords:    820,
			wantPublished: false,
			wantCalls:     0,
		},
		{
			name:          "rejects generated article below 420-word quality gate",
			lastAt:        now.Add(-24 * time.Hour),
			raw:           groundedRaw,
			synthWords:    300,
			wantPublished: false,
			wantErr:       true,
			wantCalls:     2,
		},
		{
			name:          "publishes valid grounded 520-word match report",
			lastAt:        now.Add(-24 * time.Hour),
			raw:           groundedRaw,
			synthWords:    520,
			wantPublished: true,
			wantCalls:     1,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			repo := &stubArticleRepo{lastAt: tc.lastAt, matches: []domain.Match{match}, existing: map[string]bool{}}
			synth := &stubSynth{wordCount: tc.synthWords}
			uc := NewGenerateEditorialArticleUseCase(repo, synth, slog.New(slog.NewTextHandler(io.Discard, nil))).
				WithTacticsProvider(&stubArticleTacticsProvider{raw: tc.raw})
			published, err := uc.Execute(context.Background(), now)
			if (err != nil) != tc.wantErr {
				t.Fatalf("Execute() err = %v, wantErr = %v", err, tc.wantErr)
			}
			if published != tc.wantPublished {
				t.Fatalf("published = %v, want %v", published, tc.wantPublished)
			}
			if synth.calls != tc.wantCalls {
				t.Fatalf("synth calls = %d, want %d", synth.calls, tc.wantCalls)
			}
		})
	}
}
