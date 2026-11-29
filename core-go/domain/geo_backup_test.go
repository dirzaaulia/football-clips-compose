package domain

import (
	"math"
	"testing"
)

func TestUniversalCombinedWatchability(t *testing.T) {
	tests := []struct {
		name    string
		primary *RegionInfo
		backup  *RegionInfo
		wantMin float64
		wantMax float64
	}{
		{
			name:    "Serie A blocked IT + Italian backup allowed IT = 100%",
			primary: &RegionInfo{Blocked: []string{"IT"}},
			backup:  &RegionInfo{Allowed: []string{"IT"}},
			wantMin: 99.9,
			wantMax: 100.0,
		},
		{
			name:    "Concacaf blocked 7 LATAM + unrestricted backup = 100%",
			primary: &RegionInfo{Blocked: []string{"BZ", "CR", "GT", "HN", "NI", "PA", "SV"}},
			backup:  &RegionInfo{WatchabilityPct: 100.0},
			wantMin: 99.9,
			wantMax: 100.0,
		},
		{
			name:    "Bundesliga blocked 5 + Sky DE allowed 3 (DE/AT/CH) = 247/249 (~99.2%)",
			primary: &RegionInfo{Blocked: []string{"DE", "AT", "CH", "US", "GB"}},
			backup:  &RegionInfo{Allowed: []string{"DE", "AT", "CH"}},
			wantMin: 99.1,
			wantMax: 99.3,
		},
		{
			name:    "Primary allowed US/CA + Backup allowed GB/DE/FR = 5/249 (~2.0%)",
			primary: &RegionInfo{Allowed: []string{"US", "CA"}},
			backup:  &RegionInfo{Allowed: []string{"GB", "DE", "FR"}},
			wantMin: 1.9,
			wantMax: 2.1,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got := CombinedWatchabilityPct(tc.primary, tc.backup)
			if got < tc.wantMin || got > tc.wantMax {
				t.Errorf("CombinedWatchabilityPct() = %.2f, want [%.2f, %.2f]", got, tc.wantMin, tc.wantMax)
			}
		})
	}
}

func TestCountNewlyCoveredCountries(t *testing.T) {
	primary := &RegionInfo{Blocked: []string{"DE", "AT", "CH", "US", "GB"}}
	skyDE := &RegionInfo{Allowed: []string{"DE", "AT", "CH"}}
	sameBlock := &RegionInfo{Blocked: []string{"DE", "AT", "CH", "US", "GB"}}

	if got := CountNewlyCoveredCountries(primary, skyDE); got != 3 {
		t.Errorf("expected 3 newly covered countries for Sky DE, got %d", got)
	}
	if got := CountNewlyCoveredCountries(primary, sameBlock); got != 0 {
		t.Errorf("expected 0 newly covered countries for identical blocklist, got %d", got)
	}
	if math.Abs(CombinedWatchabilityPct(primary, nil)-97.991967) > 0.05 {
		t.Errorf("expected primary-only ~97.99%%")
	}
}
