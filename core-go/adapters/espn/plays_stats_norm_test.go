package espn

import (
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func fPtr(v float64) *float64 { return &v }

func TestNormalizePercentStats(t *testing.T) {
	stats := []domain.RawTeamStat{
		{Key: "possessionPct", Label: "Possession", HomeDisplay: "56.8", AwayDisplay: "43.2", HomeValue: fPtr(56.8), AwayValue: fPtr(43.2)},
		{Key: "accuratePasses", Label: "Accurate Passes", HomeDisplay: "411", AwayDisplay: "286", HomeValue: fPtr(411), AwayValue: fPtr(286)},
		{Key: "totalPasses", Label: "Total Passes", HomeDisplay: "473", AwayDisplay: "367", HomeValue: fPtr(473), AwayValue: fPtr(367)},
		{Key: "passPct", Label: "Pass Completion %", HomeDisplay: "0.9", AwayDisplay: "0.8", HomeValue: fPtr(0.9), AwayValue: fPtr(0.8)},
		{Key: "shotsOnTarget", Label: "Shots on Target", HomeDisplay: "2", AwayDisplay: "8", HomeValue: fPtr(2), AwayValue: fPtr(8)},
		{Key: "totalShots", Label: "Total Shots", HomeDisplay: "9", AwayDisplay: "13", HomeValue: fPtr(9), AwayValue: fPtr(13)},
		{Key: "shotPct", Label: "On Target %", HomeDisplay: "0.2", AwayDisplay: "0.6", HomeValue: fPtr(0.2), AwayValue: fPtr(0.6)},
		{Key: "tacklePct", Label: "Tackle %", HomeDisplay: "0.7", AwayDisplay: "0.6", HomeValue: fPtr(0.7), AwayValue: fPtr(0.6)},
	}
	normalizePercentStats(stats)

	if stats[0].HomeDisplay != "56.8" || stats[0].AwayDisplay != "43.2" {
		t.Fatalf("possessionPct must stay untouched, got %q / %q", stats[0].HomeDisplay, stats[0].AwayDisplay)
	}
	if stats[3].HomeDisplay != "86.9%" || stats[3].AwayDisplay != "77.9%" {
		t.Fatalf("passPct = %q / %q, want 86.9%% / 77.9%%", stats[3].HomeDisplay, stats[3].AwayDisplay)
	}
	if stats[6].HomeDisplay != "22.2%" || stats[6].AwayDisplay != "61.5%" {
		t.Fatalf("shotPct = %q / %q, want 22.2%% / 61.5%%", stats[6].HomeDisplay, stats[6].AwayDisplay)
	}
	if stats[7].HomeDisplay != "70%" || stats[7].AwayDisplay != "60%" {
		t.Fatalf("tacklePct fallback = %q / %q, want 70%% / 60%%", stats[7].HomeDisplay, stats[7].AwayDisplay)
	}
}
