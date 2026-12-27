package domain

import "testing"

func TestValidateRejectsDoubleClosingAndISODate(t *testing.T) {
	schalke := MatchFactSheet{
		HomeTeam: "Schalke 04", AwayTeam: "Borussia Mönchengladbach",
		HomeScore: 2, AwayScore: 1,
		Goals: []MatchFactEvent{{Minute: "30'", Team: "Schalke 04", Player: "Hwang Hee-Chan"}},
	}
	dupClose := &EditorialArticle{
		Title: "Schalke 04 Beat Gladbach 2-1",
		Content: []string{
			"## Final Whistle", "Hwang scored in a 2-1 result.",
			"## Match Summary", "Summary text here.",
		},
	}
	if err := schalke.ValidateAgainstFacts(dupClose); err == nil {
		t.Fatal("expected multiple closing headings to fail")
	}
	isoDate := EditorialArticle{
		Slug: "match-report-a-vs-b-2026-12-26", Title: "A 1-0 B", Subtitle: "Match on 2026-12-26",
		Excerpt: "Summary.", Category: "Match Report", RelatedLeague: "Premier League",
		KeyTacticalTakeaways: []string{"A", "B", "C"}, Content: buildParagraphs(450),
	}
	if err := isoDate.Validate(420); err == nil {
		t.Fatal("expected raw ISO date in body/subtitle to fail")
	}
	copied := EditorialArticle{
		Slug: "match-report-a-vs-b-2026-12-26", Title: "A 1-0 B", Subtitle: "Shot from the centre of the box",
		Excerpt: "Summary.", Category: "Match Report", RelatedLeague: "Premier League",
		KeyTacticalTakeaways: []string{"A", "B", "C"}, Content: buildParagraphs(450),
	}
	if err := copied.Validate(420); err == nil {
		t.Fatal("expected verbatim ESPN prose to fail")
	}
}
