package domain

import (
	"testing"
	"time"
)

func TestWave1WrongVideoAndDurationGuards(t *testing.T) {
	kickoff := time.Date(2026, 12, 20, 15, 0, 0, 0, time.UTC)
	pubOK := kickoff.Add(3 * time.Hour)
	pubLate := kickoff.Add(25 * 24 * time.Hour)
	h, a := 2, 1
	m := Match{ID: 1, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", HomeScore: &h, AwayScore: &a, UTCDate: kickoff}

	// Women's / U21 / Throwback / Preview must be rejected
	for _, badTitle := range []string{
		"Arsenal vs Chelsea | Women's Super League Highlights",
		"Arsenal U21 vs Chelsea U21 Highlights",
		"Throwback: Arsenal 2-1 Chelsea Classic Match",
		"Full Match Replay: Arsenal vs Chelsea",
		"Arsenal vs Chelsea Match Preview & Press Conference",
		"Arsenal vs Chelsea #Shorts",
	} {
		if !IsNonFootballTitle(badTitle) {
			t.Errorf("expected IsNonFootballTitle(%q) = true", badTitle)
		}
	}

	// Zero duration must fail closed
	vs := CheckLinkedVideo(m, LinkedVideo{
		VideoID: "abc", Title: "Arsenal 2-1 Chelsea Highlights", Official: true,
		PublishedAt: &pubOK, DurationSeconds: 0, Tier: 2, HasKeyword: true,
	})
	if len(vs) == 0 || vs[0].Rule != RuleBadDuration {
		t.Fatalf("expected RuleBadDuration for 0s, got %v", vs)
	}

	// Upper publish-date bound (>21 days) must fail
	vsLate := CheckLinkedVideo(m, LinkedVideo{
		VideoID: "abc", Title: "Arsenal 2-1 Chelsea Highlights", Official: true,
		PublishedAt: &pubLate, DurationSeconds: 180, Tier: 2, HasKeyword: true,
	})
	foundLate := false
	for _, v := range vsLate {
		if v.Rule == RulePublishedTooLate {
			foundLate = true
		}
	}
	if !foundLate {
		t.Fatalf("expected RulePublishedTooLate, got %v", vsLate)
	}

	// <90s without Gemini verdict must fail (MinHighlightSeconds = 90)
	vsShort := CheckLinkedVideo(m, LinkedVideo{
		VideoID: "abc", Title: "Arsenal 2-1 Chelsea Highlights", Official: true,
		PublishedAt: &pubOK, DurationSeconds: 80, Tier: 2, HasKeyword: true,
	})
	foundNeeds := false
	for _, v := range vsShort {
		if v.Rule == RuleNeedsVerdict {
			foundNeeds = true
		}
	}
	if !foundNeeds {
		t.Fatalf("expected RuleNeedsVerdict for 80s without verdict, got %v", vsShort)
	}

	// <90s WITH Gemini full_highlight verdict (non-Short) must pass
	vsProven := CheckLinkedVideo(m, LinkedVideo{
		VideoID: "abc", Title: "Arsenal 2-1 Chelsea Highlights", Official: true,
		PublishedAt: &pubOK, DurationSeconds: 80, Tier: 2, HasKeyword: true, Verdict: VerdictFullHighlight,
	})
	if len(vsProven) != 0 {
		t.Fatalf("expected 80s with Gemini full_highlight verdict to pass, got %v", vsProven)
	}
}
