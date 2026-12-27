package domain

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestComputeSpatialXGCalibration(t *testing.T) {
	pen := ComputeSpatialXG(ShotXGInput{X: 88, Y: 50, IsPenalty: true})
	if pen != 0.79 {
		t.Fatalf("expected penalty xG 0.79, got %.3f", pen)
	}
	closeShot := ComputeSpatialXG(ShotXGInput{X: 93, Y: 50, AttackingRight: true, BodyPart: "right_foot", IsBigChance: true})
	wideShot := ComputeSpatialXG(ShotXGInput{X: 72, Y: 18, AttackingRight: true, BodyPart: "header"})
	if closeShot <= wideShot || closeShot < 0.25 {
		t.Fatalf("expected close central shot (%.3f) > wide header (%.3f)", closeShot, wideShot)
	}
}

func TestBuildMatchTacticsSpatialAndTiering(t *testing.T) {
	plays := []RawPlayItem{
		{ID: "p1", Sequence: 1, Period: 1, Clock: "10'", Minute: 10, Side: "home", TypeCode: "pass", TypeText: "Pass", PlayerName: "Odegaard", HasCoords: true, X: 65, Y: 48},
		{ID: "p2", Sequence: 2, Period: 1, Clock: "10'", Minute: 10, Side: "home", TypeCode: "pass", TypeText: "Pass", PlayerName: "Saka", HasCoords: true, X: 74, Y: 25},
		{ID: "p3", Sequence: 3, Period: 1, Clock: "11'", Minute: 11, Side: "home", TypeCode: "pass", TypeText: "Pass", PlayerName: "Odegaard", HasCoords: true, X: 76, Y: 45},
		{ID: "p4", Sequence: 4, Period: 1, Clock: "11'", Minute: 11, Side: "home", TypeCode: "pass", TypeText: "Pass", PlayerName: "Saka", HasCoords: true, X: 82, Y: 42},
		{ID: "p5", Sequence: 5, Period: 1, Clock: "12'", Minute: 12, Side: "home", TypeCode: "pass", TypeText: "Pass", PlayerName: "Rice", HasCoords: true, X: 70, Y: 50},
		{ID: "p6", Sequence: 6, Period: 1, Clock: "12'", Minute: 12, Side: "home", TypeCode: "shot", TypeText: "Goal", PlayerName: "Saka", AssistName: "Odegaard", HasCoords: true, X: 90, Y: 46, ScoringPlay: true},
		{ID: "p7", Sequence: 7, Period: 1, Clock: "25'", Minute: 25, Side: "away", TypeCode: "shot", TypeText: "Saved Shot", PlayerName: "Palmer", HasCoords: true, X: 82, Y: 52},
		{ID: "p8", Sequence: 8, Period: 1, Clock: "40'", Minute: 40, Side: "home", TypeCode: "shot", TypeText: "Shot", PlayerName: "Havertz", HasCoords: true, X: 86, Y: 49},
	}
	for i := 0; i < 10; i++ {
		plays = append(plays, RawPlayItem{
			ID: string(rune('a' + i)), Sequence: 20 + i, Period: 2, Clock: "60'", Minute: 60,
			Side: "home", TypeCode: "pass", TypeText: "Pass", PlayerName: "Rice", HasCoords: true, X: 71, Y: 50,
		})
	}
	res := BuildMatchTactics(RawTacticsInput{
		MatchID: 401879255, CompetitionCode: "PL", Status: "FINISHED",
		HomeTeam: TacticsTeamMeta{ID: "359", Name: "Arsenal", Color: "#EF0107", Score: 1},
		AwayTeam: TacticsTeamMeta{ID: "363", Name: "Chelsea", Color: "#034694", Score: 0},
		Plays:    plays,
	}, time.Unix(1700000000, 0).UTC())

	if res.DataTier != Tier1Spatial {
		t.Fatalf("expected %s, got %s", Tier1Spatial, res.DataTier)
	}
	if len(res.ShotMap) != 3 || res.XGSummary.Home <= 0 {
		t.Fatalf("expected 3 spatial shots and positive home xG, got %d (%.2f)", len(res.ShotMap), res.XGSummary.Home)
	}
	if !res.PassNetwork.Home.Available || len(res.PassNetwork.Home.Links) == 0 {
		t.Fatalf("expected available home pass network with links")
	}
	if !res.ZoneControl.Available || res.ZoneControl.Zone14HomePct <= 50 {
		t.Fatalf("expected dominant Zone 14 home control, got %.1f%%", res.ZoneControl.Zone14HomePct)
	}
}

func TestBuildMatchTacticsBoxscoreDegradationAndGoldenFixture(t *testing.T) {
	v8, v2 := 8.0, 2.0
	res := BuildMatchTactics(RawTacticsInput{
		MatchID: 999001, CompetitionCode: "IDN", Status: "FINISHED",
		HomeTeam: TacticsTeamMeta{Name: "Persib", Color: "#00529B", Score: 2},
		AwayTeam: TacticsTeamMeta{Name: "Persija", Color: "#D32F2F", Score: 1},
		TeamStats: []RawTeamStat{
			{Key: "totalShots", Label: "Shots", HomeDisplay: "8", AwayDisplay: "2", HomeValue: &v8, AwayValue: &v2},
			{Key: "possessionPct", Label: "Possession", HomeDisplay: "55%", AwayDisplay: "45%"},
		},
	}, time.Now())
	if res.DataTier != Tier2Boxscore || !res.XGSummary.IsEstimated || len(res.ShotMap) != 0 {
		t.Fatalf("expected honest TIER_2_BOXSCORE estimated xG without fake shots, got tier=%s", res.DataTier)
	}

	raw, err := os.ReadFile(filepath.FromSlash("../../openspec/specs/contracts/fixtures/match-tactics.json"))
	if err != nil {
		t.Fatalf("read golden fixture: %v", err)
	}
	var decoded MatchTactics
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("unmarshal golden fixture: %v", err)
	}
	if decoded.MatchID != 401879255 || decoded.DataTier != Tier1Spatial {
		t.Fatalf("unexpected golden fixture values: %+v", decoded)
	}
}
