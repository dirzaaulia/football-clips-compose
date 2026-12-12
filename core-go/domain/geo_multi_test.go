package domain

import "testing"

func TestCombinedVideosWatchabilityPct_MultiBackupUnion(t *testing.T) {
	v1 := &RegionInfo{Allowed: []string{"GB", "IE"}}
	v2 := &RegionInfo{Allowed: []string{"US", "CA", "ID"}}
	v3 := &RegionInfo{Allowed: []string{"ID", "MY", "SG"}}

	pct := CombinedVideosWatchabilityPct([]*RegionInfo{v1, v2, v3})
	// Unique union: GB, IE, US, CA, ID, MY, SG = 7 / 249 * 100
	expected := 7.0 / 249.0 * 100.0
	if pct < expected-0.01 || pct > expected+0.01 {
		t.Fatalf("expected ~%.4f, got %.4f", expected, pct)
	}
	if gain := CountNewlyCoveredAcrossSet([]*RegionInfo{v1, v2}, v3); gain != 2 {
		t.Fatalf("expected 2 newly covered countries (MY, SG), got %d", gain)
	}
}

func TestResolveMatchPlayback_PrefersEmbeddableBackup(t *testing.T) {
	embFalse := false
	embTrue := true
	pID := "primary1"
	bID := "backup1"
	m := Match{
		HighlightVideoID: &pID,
		RegionInfo: &RegionInfo{
			WatchabilityPct: 100,
			Embeddable:      &embFalse,
		},
		BackupHighlightVideoID: &bID,
		BackupRegionInfo: &RegionInfo{
			WatchabilityPct: 100,
			Embeddable:      &embTrue,
		},
	}

	res := ResolveMatchPlayback(m, "ID")
	if res.VideoID != "backup1" || res.PlaybackMode != "embed" {
		t.Fatalf("expected embeddable backup1, got video=%q mode=%q", res.VideoID, res.PlaybackMode)
	}
}

func TestResolveMatchPlayback_GeoBlocked(t *testing.T) {
	embTrue := true
	pID := "ukOnly"
	m := Match{
		HighlightVideoID: &pID,
		RegionInfo: &RegionInfo{
			Allowed:    []string{"GB"},
			Embeddable: &embTrue,
		},
	}

	res := ResolveMatchPlayback(m, "ID")
	if res.PlaybackMode != "region_blocked" || res.BlockedCountry != "ID" {
		t.Fatalf("expected region_blocked for ID, got mode=%q blocked=%q", res.PlaybackMode, res.BlockedCountry)
	}
}
