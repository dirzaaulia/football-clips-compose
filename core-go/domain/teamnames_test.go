package domain

import "testing"

func TestTeamMatchesTitleRealCases(t *testing.T) {
	cases := []struct {
		title, team string
		want        bool
	}{
		{"Olympiakos 2-4 AC Milan | Europa League 26/27 Match Highlights", "Olympiacos", true},
		{"Uruguay 5-0 República Dominicana | Amistoso", "Dominican Republic", true},
		{"Гент - Црвена звезда 1:1, најбољи моменти", "Red Star Belgrade", true},
		{"Kirk Cousins has thrown two interceptions", "Getafe", false},
		{"Sean Payton interrupting the ref in New England", "England", true},
		{"Al Qadsiah win it LATE to move TOP of the table", "Al Qadsiah", true},
		{"Fenix FC highlights", "Phoenix Rising", false},
	}
	for _, c := range cases {
		if got := TeamMatchesTitle(c.title, c.team); got != c.want {
			t.Errorf("TeamMatchesTitle(%q,%q)=%v want %v", c.title, c.team, got, c.want)
		}
	}
}

func TestRegisterTeamAliasesFromClubShortName(t *testing.T) {
	RegisterTeamAliases("Wolverhampton Wanderers FC Test", "Wolves Test")
	if !TeamMatchesTitle("Wolves Test 1-0 Villa highlights", "Wolverhampton Wanderers FC Test") {
		t.Fatal("registered short name must match")
	}
}

func TestTeamMatchesArabicPLTitle(t *testing.T) {
	RegisterTeamAliases("Hull City", "هال سيتي")
	RegisterTeamAliases("Liverpool", "ليفربول")
	title := "ملخص مباراة هال سيتي وليفربول | الدوري الانجليزي الممتاز - الجولة 17"
	if !TeamMatchesTitle(title, "Hull City") {
		t.Fatalf("expected Hull City to match Arabic title %q", title)
	}
	if !TeamMatchesTitle(title, "Liverpool") {
		t.Fatalf("expected Liverpool (with attached و prefix) to match Arabic title %q", title)
	}
}

func TestIsNonFootballTitle(t *testing.T) {
	for title, want := range map[string]bool{
		"NBA Highlights | Chicago Bulls @ Charlotte Hornets": true,
		"Kirk Cousins has thrown two interceptions NFL":      true,
		"Chicago Fire 2-1 Charlotte FC | MLS Highlights":     false,
	} {
		if got := IsNonFootballTitle(title); got != want {
			t.Errorf("IsNonFootballTitle(%q)=%v want %v", title, got, want)
		}
	}
}

func TestTitleScoreConflicts(t *testing.T) {
	two, four := 2, 4
	cases := map[string]bool{
		"Olympiakos 2-4 AC Milan | Highlights": false,
		"AC Milan 4-2 Olympiakos":              false,
		"Napoli 1-1 AC Milan | Serie A":        true,
		"Late winner stuns the league":         false,
	}
	for title, want := range cases {
		if got := TitleScoreConflicts(title, &two, &four); got != want {
			t.Errorf("%q: got %v want %v", title, got, want)
		}
	}
	if TitleScoreConflicts("Napoli 1-1 Milan", nil, nil) {
		t.Error("unknown score must not conflict")
	}
}
