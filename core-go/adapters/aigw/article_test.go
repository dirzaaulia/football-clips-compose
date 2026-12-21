package aigw

import (
	"strings"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestNormalizeSoftCliches(t *testing.T) {
	in := "This win was a testament to teamwork. In conclusion, we delve into a masterclass and tapestry."
	got := normalizeSoftCliches(in)
	for _, banned := range []string{"testament to", "in conclusion,", "delve into", "masterclass", "tapestry"} {
		if strings.Contains(strings.ToLower(got), banned) {
			t.Fatalf("expected %q to be normalized out of %q", banned, got)
		}
	}
	if !strings.Contains(got, "teamwork") || !strings.Contains(got, "clear proof of") {
		t.Fatalf("expected factual prose preserved, got %q", got)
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
}
