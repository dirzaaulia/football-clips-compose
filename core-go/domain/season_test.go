package domain

import (
	"testing"
	"time"
)

func TestActiveSeasonRolloverMakesPreviousSeasonArchive(t *testing.T) {
	t.Cleanup(func() { configuredSeason.Store(0) })
	SetActiveSeason(2026)
	if IsArchiveSeason(2026) || !IsArchiveSeason(2025) {
		t.Fatal("2026 must be active and 2025 archive while the active season is 2026")
	}
	SetActiveSeason(2027)
	if !IsArchiveSeason(2026) || IsArchiveSeason(2027) {
		t.Fatal("after rollover 2026 must be immutable archive and 2027 active")
	}
	if got := ActiveSeason(time.Now()); got != 2027 {
		t.Fatalf("want 2027, got %d", got)
	}
}

func TestSetActiveSeasonIgnoresValuesBelowFloor(t *testing.T) {
	t.Cleanup(func() { configuredSeason.Store(0) })
	SetActiveSeason(2020)
	if configuredSeason.Load() != 0 {
		t.Fatal("seasons below the archive floor must be ignored")
	}
}
