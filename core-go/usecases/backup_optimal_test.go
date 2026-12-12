package usecases

import (
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestCombinedPrimaryPlusBackupPromotesOptimalLinked(t *testing.T) {
	embFalse := false
	embTrue := true
	primary := &domain.RegionInfo{
		Allowed:         []string{"DE", "AT", "CH"},
		Embeddable:      &embFalse,
		WatchabilityPct: 1.2,
	}
	backup := &domain.RegionInfo{
		Embeddable:      &embTrue,
		WatchabilityPct: 100.0,
	}
	regions := collectExistingRegions(primary, backup, nil)
	if !hasAnyEmbeddableRegion(regions) {
		t.Fatal("expected backup embeddable=true to satisfy hasAnyEmbeddableRegion")
	}
	if ww := domain.CombinedVideosWatchabilityPct(regions); ww < 99.9 {
		t.Fatalf("expected combined WW >= 99.9%%, got %.2f%%", ww)
	}
}
