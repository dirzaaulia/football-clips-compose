package domain

import (
	"testing"
	"time"
)

var queueNow = time.Date(2026, 12, 17, 12, 0, 0, 0, time.UTC)

func queueMatch(id int64, ageHours float64, videoID string, reg *RegionInfo) Match {
	check := queueNow.Add(-100 * time.Hour)
	m := Match{
		ID: id, Status: "FINISHED", UTCDate: queueNow.Add(-time.Duration(ageHours * float64(time.Hour))),
		RegionInfo: reg, LastYouTubeCheck: &check,
	}
	if videoID != "" {
		m.HighlightVideoID = &videoID
	}
	return m
}

func ukOnly(sweeps int) *RegionInfo {
	emb := false
	return &RegionInfo{Allowed: []string{"GB", "IE"}, Embeddable: &emb, SweepCount: sweeps, Tier: 2}
}

func ids(matches []Match) []int64 {
	out := make([]int64, 0, len(matches))
	for _, m := range matches {
		out = append(out, m.ID)
	}
	return out
}

func TestSelectDueHighlightsSkipsDeadEntriesAndPutsNewestWeekFirst(t *testing.T) {
	matches := []Match{
		queueMatch(1, 20*24, "old", ukOnly(3)),      // linked older than 14d: can never be processed
		queueMatch(2, 25*24, "", nil),               // old, still unlinked
		queueMatch(401932187, 16, "sky", ukOnly(9)), // this week, geo locked, sweeps used up early
		queueMatch(3, 30, "", nil),                  // this week, unlinked
	}
	got := ids(SelectDueHighlights(matches, queueNow, 200))
	want := []int64{3, 401932187, 2}
	if len(got) != len(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("got %v, want %v", got, want)
		}
	}
}

func TestSweepCapReached(t *testing.T) {
	cases := []struct {
		name string
		age  float64
		want bool
	}{
		{"same day", 10, false},
		{"priority week", 9 * 24, false},
		{"older than priority weeks", 20 * 24, true},
	}
	for _, c := range cases {
		if got := SweepCapReached(queueMatch(1, c.age, "v", ukOnly(8)), queueNow); got != c.want {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

func TestWeekOfMatchesTelemetryBuckets(t *testing.T) {
	for day, want := range map[int]string{1: "2026-12-W1", 7: "2026-12-W1", 8: "2026-12-W2", 29: "2026-12-W5", 31: "2026-12-W5"} {
		if got := WeekOf(time.Date(2026, 12, day, 0, 0, 0, 0, time.UTC)).String(); got != want {
			t.Errorf("day %d: got %s, want %s", day, got, want)
		}
	}
	firstOfJanuary := time.Date(2027, 1, 2, 0, 0, 0, 0, time.UTC)
	if !IsPriorityWeek(time.Date(2026, 12, 30, 0, 0, 0, 0, time.UTC), firstOfJanuary) {
		t.Error("previous week must cross the month boundary")
	}
}

func TestPairGuard(t *testing.T) {
	m := queueMatch(1, 10, "old", &RegionInfo{Blocked: []string{"ID", "MY"}})
	narrow := VideoCandidate{VideoID: "new", AllowedCountries: []string{"GB"}}
	if LowersPairCoverage(m, narrow) {
		t.Error("old primary can stay as backup, so coverage is not lowered")
	}
	if !ShouldDemotePrimary(m, "new", candidateRegion(narrow)) {
		t.Error("old primary should move to the backup column")
	}
	emb := true
	if ShouldDemotePrimary(m, "new", &RegionInfo{Embeddable: &emb}) {
		t.Error("a perfect primary needs no partner")
	}
}

func TestRankPrimaryPrefersCoverage(t *testing.T) {
	got := RankPrimary([]VideoCandidate{
		{VideoID: "sky", AllowedCountries: []string{"GB"}, Tier: 2},
		{VideoID: "club", IsEmbeddable: true, Tier: 1},
	})
	if got[0].VideoID != "club" {
		t.Errorf("got %s first", got[0].VideoID)
	}
}
