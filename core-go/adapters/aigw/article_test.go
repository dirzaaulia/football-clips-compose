package aigw

import (
	"strings"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestNormalizeSoftCliches(t *testing.T) {
	in := "This win was a testament to teamwork. Delve into a masterclass and tapestry."
	got := normalizeSoftCliches(in)
	for _, banned := range []string{"testament to", "delve into", "masterclass", "tapestry"} {
		if strings.Contains(strings.ToLower(got), banned) {
			t.Fatalf("expected %q to be normalized out of %q", banned, got)
		}
	}
	if !strings.Contains(got, "teamwork") || !strings.Contains(got, "clear proof of") {
		t.Fatalf("expected factual prose preserved, got %q", got)
	}
}

func TestParseGeneratedArticleJSONNestedArraysAndHeadings(t *testing.T) {
	raw := "```json\n" +
		`{"title":["Genoa 0-2 Udinese"],"subtitle":"Away win","category":"Match Report","tags":["Serie A","Genoa"],` +
		`"excerpt":"Udinese beat Genoa 2-0.","content":[["## How the Match Unfolded\nFirst para.","Second para."],"## Key Moments\nZarraga scored."],` +
		`"key_tactical_takeaways":[["Point one"],["Point two","Point three"]]}` +
		"\n```"
	parsed, err := parseGeneratedArticleJSON(raw)
	if err != nil {
		t.Fatalf("parseGeneratedArticleJSON failed: %v", err)
	}
	if string(parsed.Title) != "Genoa 0-2 Udinese" {
		t.Fatalf("title = %q", parsed.Title)
	}
	if len(parsed.Content) != 5 || parsed.Content[0] != "## How the Match Unfolded" || parsed.Content[3] != "## Key Moments" {
		t.Fatalf("expected headings split cleanly, got %#v", []string(parsed.Content))
	}
	if len(parsed.KeyTacticalTakeaways) != 3 {
		t.Fatalf("takeaways = %#v", []string(parsed.KeyTacticalTakeaways))
	}
}

func TestBuildEditorialPromptAvoidsPinkElephantCliches(t *testing.T) {
	prompt := buildEditorialPrompt(domain.MatchFactSheet{
		CompetitionName: "La Liga",
		MatchDate:       "2026-12-20",
		HomeTeam:        "Deportivo",
		AwayTeam:        "Real Madrid",
		HomeScore:       0,
		AwayScore:       3,
	})
	for _, bad := range []string{"testament to", "delve into", "tactical chess", "tapestry", "in conclusion,"} {
		if strings.Contains(strings.ToLower(prompt), bad) {
			t.Fatalf("prompt should not prime banned phrase %q", bad)
		}
	}
	if !strings.Contains(strings.ToLower(prompt), "neutral third-person") {
		t.Fatalf("prompt must mandate neutral third-person")
	}
}
