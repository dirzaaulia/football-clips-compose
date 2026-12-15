package domain

import (
	"testing"
	"time"
)

func invMatch() Match {
	return Match{HomeTeamName: "Hull City", AwayTeamName: "Tottenham Hotspur", UTCDate: time.Date(2026, 12, 1, 15, 0, 0, 0, time.UTC)}
}

func hasRule(vs []Violation, rule string) bool {
	for _, v := range vs {
		if v.Rule == rule {
			return true
		}
	}
	return false
}

func TestCheckLinkedVideoRejectsUnofficialEarlyAndOffTopic(t *testing.T) {
	early := time.Date(2026, 12, 1, 14, 0, 0, 0, time.UTC)
	vs := CheckLinkedVideo(invMatch(), LinkedVideo{VideoID: "x", Title: "NBA Highlights Hull City", PublishedAt: &early, DurationSeconds: 20})
	for _, r := range []string{RuleNotOfficial, RulePublishedTooEarly, RuleBadDuration, RuleNonFootball} {
		if !hasRule(vs, r) {
			t.Errorf("missing rule %s in %v", r, vs)
		}
	}
}

func TestCheckLinkedVideoAcceptsOfficialHighlight(t *testing.T) {
	late := time.Date(2026, 12, 1, 19, 0, 0, 0, time.UTC)
	vs := CheckLinkedVideo(invMatch(), LinkedVideo{VideoID: "ok", Title: "Hull City 1-2 Spurs | Highlights", Official: true, PublishedAt: &late, DurationSeconds: 300, Tier: 2})
	if len(vs) != 0 {
		t.Fatalf("unexpected violations: %v", vs)
	}
}

func TestCheckLinkedVideoTeamMismatchExemptsTierOneWindowUploads(t *testing.T) {
	late := time.Date(2026, 12, 1, 19, 0, 0, 0, time.UTC)
	base := LinkedVideo{VideoID: "v", Title: "Late winner stuns the league", Official: true, PublishedAt: &late, DurationSeconds: 200}
	if !hasRule(CheckLinkedVideo(invMatch(), base), RuleTeamMismatch) {
		t.Fatal("tier 2 title without any team must be a violation")
	}
	base.Tier = 1
	if hasRule(CheckLinkedVideo(invMatch(), base), RuleTeamMismatch) {
		t.Fatal("tier 1 (club/league) channel title without team names is allowed")
	}
}

func TestCheckMatchLinksStructural(t *testing.T) {
	p, b := "same", "same"
	m := invMatch()
	m.HighlightVideoID, m.BackupHighlightVideoID = &p, &b
	vs := CheckMatchLinks(m)
	if !hasRule(vs, RulePrimaryIsBackup) || !hasRule(vs, RuleRegionMissing) {
		t.Fatalf("want PRIMARY_EQUALS_BACKUP and REGION_INFO_MISSING, got %v", vs)
	}
	m.HighlightVideos = []VideoMetadata{{VideoID: "other"}}
	if !hasRule(CheckMatchLinks(m), RuleJSONMissing) {
		t.Fatal("jsonb inconsistency must be reported")
	}
}
