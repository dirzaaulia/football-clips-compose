package domain

import "testing"

func TestRuntimeAliasKeepsNameFallback(t *testing.T) {
	RegisterTeamAliases("Fallback Rotterdam", "FBR")
	tests := []struct {
		title, team string
		want        bool
	}{
		{"Highlights Fallback - Excelsior", "Fallback Rotterdam", true},
		{"FBR 2-0 Excelsior", "Fallback Rotterdam", true},
		{"Highlights Ajax - Excelsior", "Fallback Rotterdam", false},
		{"Real Madrid 1-0 Getafe", "Real Zaragoza", false},
		{"Yokohama F•Marinos HIGHLIGHTS", "Yokohama F. Marinos", true},
	}
	for _, tt := range tests {
		if got := TeamMatchesTitle(tt.title, tt.team); got != tt.want {
			t.Errorf("TeamMatchesTitle(%q, %q) = %v, want %v", tt.title, tt.team, got, tt.want)
		}
	}
}
