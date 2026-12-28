package domain

import (
	"testing"
	"time"
)

func TestGoalKickExcludedFromShotsAndGoals(t *testing.T) {
	gk := RawPlayItem{TypeText: "Goal Kick", TypeCode: "goal-kick", Text: "Goal Kick taken", Side: "home", HasCoords: true, X: 6, Y: 50}
	if isGoalPlay(gk) || isShotPlay(gk) {
		t.Fatalf("expected Goal Kick to be excluded from goal/shot detection")
	}
	goal := RawPlayItem{TypeText: "Goal", TypeCode: "goal", ScoringPlay: true, Side: "home", HasCoords: true, X: 89, Y: 48}
	if !isGoalPlay(goal) || !isShotPlay(goal) {
		t.Fatalf("expected real Goal to pass goal/shot detection")
	}
}

func TestPenaltyAreaDoesNotTriggerPenaltyXG(t *testing.T) {
	in := RawTacticsInput{
		MatchID:  1,
		HomeTeam: TacticsTeamMeta{Name: "Home"},
		AwayTeam: TacticsTeamMeta{Name: "Away"},
	}
	p := RawPlayItem{
		ID: "s1", Minute: 12, Clock: "12'", Period: 1, Side: "home",
		TypeText: "Shot", Text: "Shot saved from inside the penalty area.",
		HasCoords: true, X: 88, Y: 42,
	}
	shot := buildShotEvent(p, in, false)
	if shot.XG >= 0.75 {
		t.Fatalf("penalty area text falsely triggered penalty xG: %.3f", shot.XG)
	}
}

func TestOutcomeDoesNotLeakIntoBigChance(t *testing.T) {
	in := RawTacticsInput{
		MatchID:  2,
		HomeTeam: TacticsTeamMeta{Name: "Home"},
		AwayTeam: TacticsTeamMeta{Name: "Away"},
	}
	base := RawPlayItem{
		ID: "l1", Minute: 30, Clock: "30'", Period: 1, Side: "home",
		TypeText: "Shot", Text: "Shot from 30 yards out.",
		HasCoords: true, X: 66, Y: 50,
	}
	missed := buildShotEvent(base, in, false)
	scored := buildShotEvent(base, in, true)
	if missed.XG != scored.XG || scored.IsBigChance {
		t.Fatalf("outcome leaked into xG: missed=%.3f scored=%.3f bigChance=%t", missed.XG, scored.XG, scored.IsBigChance)
	}
}

func TestPassNetworkIgnoresFoulsAndBuildsXGRace(t *testing.T) {
	raw := RawTacticsInput{
		MatchID:  3,
		HomeTeam: TacticsTeamMeta{Name: "Home"},
		AwayTeam: TacticsTeamMeta{Name: "Away"},
		Plays: []RawPlayItem{
			{ID: "p3", Sequence: 3, Minute: 20, Period: 1, Side: "home", TypeText: "Yellow Card", PlayerName: "A", HasCoords: true, X: 50, Y: 50},
			{ID: "p1", Sequence: 1, Minute: 18, Period: 1, Side: "home", TypeText: "Shot", PlayerName: "B", HasCoords: true, X: 85, Y: 50},
			{ID: "p2", Sequence: 2, Minute: 19, Period: 1, Side: "home", TypeText: "Pass", PlayerName: "C", HasCoords: true, X: 65, Y: 50},
		},
	}
	out := BuildMatchTactics(raw, time.Date(2026, 12, 28, 0, 0, 0, 0, time.UTC))
	if !out.XGSummary.IsEstimated {
		t.Fatalf("expected modeled spatial xG summary to have IsEstimated=true")
	}
	if len(out.XGRace) < 2 {
		t.Fatalf("expected cumulative xG race points, got %d", len(out.XGRace))
	}
	for _, n := range out.PassNetwork.Home.Nodes {
		if n.Name == "A" {
			t.Fatalf("yellow card play leaked into pass network")
		}
	}
}
