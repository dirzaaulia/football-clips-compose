package domain_test

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestShouldCheckYouTubeForMatch(t *testing.T) {
	now := time.Date(2026, 11, 8, 12, 0, 0, 0, time.UTC)

	// 1. Never checked
	m1 := domain.Match{
		ID:      1,
		UTCDate: now.Add(-2 * time.Hour),
	}
	ok, reason := domain.ShouldCheckYouTubeForMatch(m1, now)
	if !ok || reason != "Never checked" {
		t.Fatalf("expected true for never checked, got %v (%s)", ok, reason)
	}

	// 2. Tier 0 (<6h, e.g. 2h old): checked 10m ago (should be false, cooldown 45m)
	check10m := now.Add(-10 * time.Minute)
	m2 := domain.Match{
		ID:               2,
		UTCDate:          now.Add(-2 * time.Hour),
		LastYouTubeCheck: &check10m,
	}
	ok, _ = domain.ShouldCheckYouTubeForMatch(m2, now)
	if ok {
		t.Fatalf("expected false for Tier 0 (<6h) check 10m ago")
	}

	// 3. Tier 0 (<6h, e.g. 2h old): checked 50m ago (cooldown 45m, should be true)
	check50m := now.Add(-50 * time.Minute)
	m3 := domain.Match{
		ID:               3,
		UTCDate:          now.Add(-2 * time.Hour),
		LastYouTubeCheck: &check50m,
	}
	ok, _ = domain.ShouldCheckYouTubeForMatch(m3, now)
	if !ok {
		t.Fatalf("expected true for Tier 0 (<6h) check 50m ago")
	}

	// 4. Tier 1a (6-24h, e.g. 12h old): checked 90m ago (cooldown 120m, should be false)
	check90m := now.Add(-90 * time.Minute)
	m4 := domain.Match{
		ID:               4,
		UTCDate:          now.Add(-12 * time.Hour),
		LastYouTubeCheck: &check90m,
	}
	ok, _ = domain.ShouldCheckYouTubeForMatch(m4, now)
	if ok {
		t.Fatalf("expected false for Tier 1a check 90m ago")
	}

	// 5. Tier 1c (3-14d, e.g. 5 days old): checked 200m ago (cooldown 720m, should be false)
	check200m := now.Add(-200 * time.Minute)
	m5 := domain.Match{
		ID:               5,
		UTCDate:          now.Add(-5 * 24 * time.Hour),
		LastYouTubeCheck: &check200m,
	}
	ok, _ = domain.ShouldCheckYouTubeForMatch(m5, now)
	if ok {
		t.Fatalf("expected false for Tier 1c check 200m ago")
	}
}

func TestIsBacklogSafeExhausted(t *testing.T) {
	now := time.Date(2026, 11, 8, 12, 0, 0, 0, time.UTC)

	// 1. Match in active 2-week news cycle (age 10 days, 5 sweeps) -> protected, NOT exhausted
	m1 := domain.Match{
		ID:      1,
		UTCDate: now.Add(-10 * 24 * time.Hour),
	}
	exhausted, _ := domain.IsBacklogSafeExhausted(m1, now, 5)
	if exhausted {
		t.Fatalf("expected not exhausted for 10-day-old match (protected <14d)")
	}

	// 2. Old match (age 16 days, 4 sweeps) -> not exhausted (< 6 sweeps)
	m2 := domain.Match{
		ID:      2,
		UTCDate: now.Add(-16 * 24 * time.Hour),
	}
	exhausted, _ = domain.IsBacklogSafeExhausted(m2, now, 4)
	if exhausted {
		t.Fatalf("expected not exhausted for match with < 6 sweeps")
	}

	// 3. Old match (age 16 days, 6 sweeps) -> EXHAUSTED
	m3 := domain.Match{
		ID:      3,
		UTCDate: now.Add(-16 * 24 * time.Hour),
	}
	exhausted, _ = domain.IsBacklogSafeExhausted(m3, now, 6)
	if !exhausted {
		t.Fatalf("expected exhausted for match with 6 sweeps and 16 days age")
	}
}

func TestSortMatchesByPriority(t *testing.T) {
	now := time.Date(2026, 11, 8, 12, 0, 0, 0, time.UTC)

	// P1: Missing highlight, < 24h
	mP1 := domain.Match{ID: 1, UTCDate: now.Add(-5 * time.Hour), CompetitionID: "PL"}
	// P2: Missing highlight, 5 days old (<14d)
	mP2 := domain.Match{ID: 2, UTCDate: now.Add(-5 * 24 * time.Hour), CompetitionID: "PL"}
	// P5: Satisfied (has embeddable 100% WW video, no block)
	vid := "abc"
	emb := true
	mP5 := domain.Match{
		ID:               3,
		UTCDate:          now.Add(-2 * time.Hour),
		HighlightVideoID: &vid,
		CompetitionID:    "PL",
		RegionInfo:       &domain.RegionInfo{Embeddable: &emb, WatchabilityPct: 100.0},
	}

	sorted := domain.SortMatchesByPriority([]domain.Match{mP5, mP2, mP1}, now)
	if sorted[0].ID != 1 || sorted[1].ID != 2 || sorted[2].ID != 3 {
		t.Fatalf("unexpected priority order: %d, %d, %d", sorted[0].ID, sorted[1].ID, sorted[2].ID)
	}
}
