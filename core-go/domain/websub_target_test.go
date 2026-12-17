package domain

import "testing"

func TestWebSubTargets(t *testing.T) {
	match := queueMatch(401932187, 4, "sky", ukOnly(3))
	match.HomeTeamName, match.AwayTeamName = "Liverpool", "AFC Bournemouth"
	old := queueMatch(2, 100, "sky", ukOnly(3))
	old.HomeTeamName, old.AwayTeamName = match.HomeTeamName, match.AwayTeamName
	cases := []struct {
		title string
		want  int
	}{
		{"HIGHLIGHTS: Liverpool 4-2 AFC Bournemouth | Carabao Cup", 1},
		{"Liverpool 4-2 Bournemouth press conference", 0},
		{"HIGHLIGHTS: Liverpool 2-0 Arsenal", 0},
	}
	for _, c := range cases {
		if got := WebSubTargets([]Match{match, old}, c.title, queueNow); len(got) != c.want {
			t.Errorf("%q: got %d targets, want %d", c.title, len(got), c.want)
		}
	}
}
