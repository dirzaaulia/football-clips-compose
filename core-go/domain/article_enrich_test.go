package domain

import "testing"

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
