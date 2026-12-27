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
		{
			name: "banned AI cliché fails quality gate",
			article: EditorialArticle{
				Slug:                 "cliche-article",
				Title:                "Match Review",
				Subtitle:             "A study in tactical chess",
				Excerpt:              "Summary.",
				Category:             "Match Report",
				RelatedLeague:        "Premier League",
				KeyTacticalTakeaways: []string{"Point 1", "Point 2", "Point 3"},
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

func TestEditorialArticleBlocksJargonAndOpta(t *testing.T) {
	for _, phrase := range []string{"Opta metrics", "Football-Data.org", "half-space overload", "tactical dossier"} {
		a := EditorialArticle{
			Slug:                 "match-report-arsenal-vs-chelsea-2026-12-20",
			Title:                "Arsenal vs Chelsea",
			Subtitle:             "Review featuring " + phrase,
			Excerpt:              "Simple summary.",
			Category:             "Match Report",
			RelatedLeague:        "Premier League",
			KeyTacticalTakeaways: []string{"A", "B", "C"},
			Content:              buildParagraphs(800),
		}
		if err := a.Validate(750); err == nil {
			t.Fatalf("expected banned phrase %q to be rejected", phrase)
		}
	}
}

func TestMatchFactSheetGrounding(t *testing.T) {
	s1, s2 := 2, 1
	m := Match{CompetitionName: "Premier League", HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", HomeScore: &s1, AwayScore: &s2}
	empty := BuildMatchFactSheet(m, MatchTactics{TeamStats: []TeamStatRow{{Label: "Possession", HomeValue: "55%", AwayValue: "45%"}}})
	if empty.IsGrounded() {
		t.Fatal("expected 2-1 match with zero verified goals to fail grounding")
	}
	grounded := BuildMatchFactSheet(m, MatchTactics{
		TeamStats: []TeamStatRow{{Label: "Possession", HomeValue: "55%", AwayValue: "45%"}},
		KeyEvents: []KeyTacticalEvent{{Side: "home", Type: "goal", TypeText: "Goal", Player: "Bukayo Saka", Clock: "23'"}},
	})
	if !grounded.IsGrounded() {
		t.Fatal("expected match with verified goal + stats to be grounded")
	}
	if !strings.Contains(grounded.FormatForPrompt(), "Bukayo Saka") {
		t.Fatal("expected verified goalscorer in prompt")
	}
}

func TestValidateAgainstFacts(t *testing.T) {
	schalke := MatchFactSheet{
		HomeTeam: "Schalke 04", AwayTeam: "Borussia Mönchengladbach",
		HomeScore: 2, AwayScore: 1,
		Goals: []MatchFactEvent{
			{Minute: "30'", Team: "Schalke 04", Player: "Hwang Hee-Chan"},
			{Minute: "50'", Team: "Borussia Mönchengladbach", Player: "Tim Kleindienst"},
			{Minute: "90'+4'", Team: "Schalke 04", Player: "Mert Can Ayhan"},
		},
	}
	good := &EditorialArticle{
		Title: "Schalke 04 Beat Gladbach 2-1 Late On",
		Content: []string{"Mert Can Ayhan struck in stoppage time after Kleindienst leveled."},
	}
	if err := schalke.ValidateAgainstFacts(good); err != nil {
		t.Fatalf("expected valid report to pass, got %v", err)
	}
	falseComeback := &EditorialArticle{
		Title: "Schalke 04 2-1 Gladbach",
		Excerpt: "Schalke 04 came from behind to win late.",
		Content: []string{"Ayhan scored the winner."},
	}
	if err := schalke.ValidateAgainstFacts(falseComeback); err == nil {
		t.Fatal("expected false comeback claim to fail ValidateAgainstFacts")
	}
	missingScore := &EditorialArticle{Title: "Late Drama", Content: []string{"Ayhan scored."}}
	if err := schalke.ValidateAgainstFacts(missingScore); err == nil {
		t.Fatal("expected missing scoreline to fail ValidateAgainstFacts")
	}
	missingScorer := &EditorialArticle{Title: "Schalke 04 2-1 Gladbach", Content: []string{"A late goal settled it."}}
	if err := schalke.ValidateAgainstFacts(missingScorer); err == nil {
		t.Fatal("expected missing scorer to fail ValidateAgainstFacts")
	}
}

func TestEditorialArticleNeutralityAndDecimals(t *testing.T) {
	base := func(sub string) EditorialArticle {
		return EditorialArticle{
			Slug:                 "match-report-genoa-vs-udinese-2026-12-20",
			Title:                "Genoa 0-2 Udinese",
			Subtitle:             sub,
			Excerpt:              "Udinese won 2-0 away at Genoa.",
			Category:             "Match Report",
			RelatedLeague:        "Serie A",
			KeyTacticalTakeaways: []string{"A", "B", "C"},
			Content:              buildParagraphs(450),
		}
	}
	for _, bad := range []string{
		"Why we lost at home",
		"Our team pushed forward",
		"Late blow for us in stoppage time",
		"Completion rate of 0.9 for Genoa",
		"Shot accuracy at 0.2",
		"Hello fellow football fans",
	} {
		a := base(bad)
		if err := a.Validate(420); err == nil {
			t.Fatalf("expected %q to be rejected", bad)
		}
	}
	// Uppercase US (United States) must pass neutrality guard.
	us := base("US Men's team beat Jamaica 2-1 with 86.9% pass accuracy")
	if err := us.Validate(420); err != nil {
		t.Fatalf("expected uppercase US and clean percentage to pass, got %v", err)
	}
}

func TestBuildEditorialSlugTransliteratesLatin(t *testing.T) {
	m1 := Match{HomeTeamName: "Alavés", AwayTeamName: "Elche"}
	if got := BuildEditorialSlug(m1); !strings.HasPrefix(got, "match-report-alaves-vs-elche-") {
		t.Fatalf("Alavés slug = %q", got)
	}
	m2 := Match{HomeTeamName: "Schalke 04", AwayTeamName: "Borussia Mönchengladbach"}
	if got := BuildEditorialSlug(m2); !strings.HasPrefix(got, "match-report-schalke-04-vs-borussia-monchengladbach-") {
		t.Fatalf("Gladbach slug = %q", got)
	}
}

func TestEnrichFactSheetSuperSubAndGoalFilter(t *testing.T) {
	s0, s2 := 0, 2
	m := Match{CompetitionName: "Serie A", HomeTeamName: "Genoa", AwayTeamName: "Udinese", HomeScore: &s0, AwayScore: &s2}
	assist := "Jurgen Ekkelenkamp"
	sheet := BuildMatchFactSheet(m, MatchTactics{
		TeamStats: []TeamStatRow{
			{Key: "possessionPct", Label: "Possession", HomeValue: "56.8", AwayValue: "43.2"},
			{Key: "passPct", Label: "Pass Completion %", HomeValue: "0.9", AwayValue: "0.8"},
		},
		KeyEvents: []KeyTacticalEvent{
			{Side: "away", Type: "goal", TypeText: "Goal", Player: "Oier Zarraga", Assist: &assist, Clock: "68'"},
			{Side: "home", Type: "goal", TypeText: "Goal", Text: "Goal disallowed for offside", Player: "Vitinha", Clock: "40'"},
		},
	})
	if len(sheet.Goals) != 1 || sheet.Goals[0].Player != "Oier Zarraga" {
		t.Fatalf("expected disallowed goal filtered out, got %+v", sheet.Goals)
	}
	if len(sheet.Stats) != 1 || sheet.Stats[0].Key != "possessionPct" {
		t.Fatalf("expected raw 0.x passPct filtered out, got %+v", sheet.Stats)
	}
	sheet.EnrichWithContext(MatchNarrativeContext{
		Venue: "Stadio Luigi Ferraris",
		Substitutions: []MatchSubEvent{
			{Minute: "61'", Team: "Udinese", Text: "Substitution, Udinese. Oier Zarraga replaces Sandi Lovric."},
		},
	})
	if len(sheet.SuperSubNotes) != 1 {
		t.Fatalf("expected super-sub note for Zarraga, got %+v", sheet.SuperSubNotes)
	}
	if len(sheet.KeyPlayers) < 2 || sheet.KeyPlayers[0] != "Oier Zarraga" {
		t.Fatalf("expected Zarraga ranked top key player, got %+v", sheet.KeyPlayers)
	}
}

func TestHeroImageForLeague(t *testing.T) {
	if got := HeroImageForLeague("LaLiga"); got != "/editorial/la-liga.svg" {
		t.Fatalf("LaLiga -> %q", got)
	}
	if got := HeroImageForLeague("Liga Portugal"); got != "/editorial/match-report.svg" {
		t.Fatalf("Liga Portugal -> %q", got)
	}
	if got := HeroImageForLeague("Premier League"); got != "/editorial/premier-league.svg" {
		t.Fatalf("Premier League -> %q", got)
	}
}
