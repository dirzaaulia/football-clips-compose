package domain

import (
	"testing"
	"time"
)

func TestBuildHighlightAuditFlagsUnofficialAndCountsCoverage(t *testing.T) {
	ko := time.Date(2026, 12, 1, 15, 0, 0, 0, time.UTC)
	pub := ko.Add(5 * time.Hour)
	ok, bad := "good", "bad"
	emb := true
	matches := []Match{
		{ID: 1, CompetitionID: "PL", HomeTeamName: "Hull City", AwayTeamName: "Spurs", UTCDate: ko, HighlightVideoID: &ok,
			RegionInfo: &RegionInfo{Embeddable: &emb, WatchabilityPct: 100}},
		{ID: 2, CompetitionID: "PL", HomeTeamName: "Hull City", AwayTeamName: "Spurs", UTCDate: ko, HighlightVideoID: &bad,
			RegionInfo: &RegionInfo{Embeddable: &emb, WatchabilityPct: 100}},
		{ID: 3, CompetitionID: "PL", UTCDate: ko},
	}
	facts := map[string]VideoFact{
		"good": {ID: "good", ChannelID: "UCgood", Title: "Hull City 1-2 Spurs Highlights", PublishedAt: &pub, DurationSeconds: 300},
		"bad":  {ID: "bad", ChannelID: "UCrandom", Title: "Hull City v Spurs highlights", PublishedAt: &pub, DurationSeconds: 300},
	}
	a := BuildHighlightAudit(AuditInput{Matches: matches, Facts: facts, IsOfficial: func(id string) (int, bool) { return 1, id == "UCgood" }})
	if a.Checked != 2 || a.Missing != 1 || a.ByRule[RuleNotOfficial] != 1 {
		t.Fatalf("unexpected audit: %+v", a)
	}
	if !a.ShouldAlert(80) {
		t.Fatal("a violation must trigger an alert")
	}
	if a.ByComp["PL"].Reach99 != 2 {
		t.Fatalf("both linked matches reach 99%%: %+v", a.ByComp["PL"])
	}
}
