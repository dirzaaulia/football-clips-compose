package usecases

import (
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestPairImprovesRequiresRealCoverageGain(t *testing.T) {
	primary := &domain.RegionInfo{Allowed: []string{"GB", "IE"}}
	old := &domain.RegionInfo{Allowed: []string{"GB"}}
	cur := domain.CombinedWatchabilityPct(primary, old)
	more := domain.VideoCandidate{VideoID: "m", Tier: 2, AllowedCountries: []string{"ID", "MY", "SG", "US"}}
	same := domain.VideoCandidate{VideoID: "s", Tier: 2, AllowedCountries: []string{"GB"}}
	if !pairImproves(primary, old, cur, more) {
		t.Fatal("a candidate adding countries must upgrade the pair")
	}
	if pairImproves(primary, old, cur, same) {
		t.Fatal("a candidate adding nothing must not replace the backup")
	}
}
