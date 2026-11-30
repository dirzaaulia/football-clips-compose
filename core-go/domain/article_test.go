package domain

import (
	"strings"
	"testing"
)

func buildParagraphs(wordCount int) []string {
	words := make([]string, wordCount)
	for i := range words {
		words[i] = "tactical"
	}
	return []string{strings.Join(words, " ")}
}

func TestEditorialArticleValidate(t *testing.T) {
	tests := []struct {
		name      string
		article   EditorialArticle
		minWords  int
		wantErr   bool
		wantCount int
	}{
		{
			name: "valid 850-word dossier passes quality gate",
			article: EditorialArticle{
				Slug:                 "ucl-3-2-5-tactical-review",
				Title:                "UCL 3-2-5 Tactical Review",
				Subtitle:             "How positional rotations unlocked low blocks",
				Excerpt:              "Deep breakdown of modern Champions League progression.",
				Category:             "Champions League",
				RelatedLeague:        "UEFA Champions League",
				KeyTacticalTakeaways: []string{"Point 1", "Point 2", "Point 3"},
				Content:              buildParagraphs(850),
			},
			minWords:  800,
			wantErr:   false,
			wantCount: 850,
		},
		{
			name: "short 400-word article fails 800-word quality gate",
			article: EditorialArticle{
				Slug:                 "short-article",
				Title:                "Short Article",
				Subtitle:             "Brief summary",
				Excerpt:              "Brief excerpt.",
				Category:             "Premier League",
				RelatedLeague:        "Premier League",
				KeyTacticalTakeaways: []string{"Point 1", "Point 2", "Point 3"},
				Content:              buildParagraphs(400),
			},
			minWords: 800,
			wantErr:  true,
		},
		{
			name: "missing tactical takeaways fails validation",
			article: EditorialArticle{
				Slug:                 "no-takeaways",
				Title:                "No Takeaways",
				Subtitle:             "Subtitle",
				Excerpt:              "Excerpt",
				Category:             "La Liga",
				RelatedLeague:        "LaLiga",
				KeyTacticalTakeaways: []string{"Only one"},
				Content:              buildParagraphs(850),
			},
			minWords: 800,
			wantErr:  true,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			err := tc.article.Validate(tc.minWords)
			if (err != nil) != tc.wantErr {
				t.Fatalf("Validate() error = %v, wantErr = %v", err, tc.wantErr)
			}
			if !tc.wantErr && tc.article.WordCount != tc.wantCount {
				t.Fatalf("WordCount = %d, want %d", tc.article.WordCount, tc.wantCount)
			}
		})
	}
}
