package domain

import "testing"

func setAllow(codes ...string) *RegionInfo { return &RegionInfo{Allowed: codes} }

func setCand(id string, emb bool, codes ...string) VideoCandidate {
	return VideoCandidate{VideoID: id, Tier: 2, IsEmbeddable: emb, AllowedCountries: codes}
}

func setCountries(prefix string, n int) []string {
	out := make([]string, 0, n)
	for i := 0; i < n; i++ {
		out = append(out, prefix+string(rune('A'+i/26))+string(rune('A'+i%26)))
	}
	return out
}

func TestSelectAlternatesPicksTheVideoThatOpensMostCountries(t *testing.T) {
	existing := []*RegionInfo{setAllow(setCountries("a", 10)...)}
	small := setCand("small", true, setCountries("b", 5)...)
	big := setCand("big", false, setCountries("c", 40)...)
	got := SelectAlternates(existing, []VideoCandidate{small, big}, 4)
	if len(got) != 2 || got[0].VideoID != "big" || got[1].VideoID != "small" {
		t.Fatalf("got %+v", got)
	}
}

func TestSelectAlternatesStopsBelowMinimumGainAndAtRoom(t *testing.T) {
	existing := []*RegionInfo{setAllow(setCountries("a", 10)...)}
	tiny := setCand("tiny", true, "ZZ", "ZX")
	if got := SelectAlternates(existing, []VideoCandidate{tiny}, 4); len(got) != 0 {
		t.Fatalf("a non-key video that opens fewer than 3 countries must not take a slot: %+v", got)
	}
	many := []VideoCandidate{setCand("x", true, setCountries("x", 8)...), setCand("y", true, setCountries("y", 8)...)}
	if got := SelectAlternates(existing, many, 1); len(got) != 1 {
		t.Fatalf("room limit ignored: %+v", got)
	}
}

func TestSelectAlternatesAcceptsSingleKeyMarketCountry(t *testing.T) {
	existing := []*RegionInfo{setAllow("GB", "US")}
	vidio := setCand("vidio_id", false, "ID")
	espnBR := setCand("espn_br", false, "BR")
	big := setCand("big_mena", false, setCountries("m", 20)...)
	got := SelectAlternates(existing, []VideoCandidate{vidio, espnBR, big}, 4)
	if len(got) != 3 || got[0].VideoID != "big_mena" {
		t.Fatalf("expected big_mena first plus both ID and BR key markets, got %+v", got)
	}
	alreadyCovered := []*RegionInfo{setAllow("GB", "US", "ID")}
	if got2 := SelectAlternates(alreadyCovered, []VideoCandidate{vidio}, 4); len(got2) != 0 {
		t.Fatalf("expected ID alternate skipped when ID is already covered, got %+v", got2)
	}
}

func TestMeetsCoverageTargetUsesTheWholeSet(t *testing.T) {
	id, bk, alt := "p", "b", "alt"
	m := Match{
		HighlightVideoID: &id, RegionInfo: setAllow(setCountries("a", 20)...),
		BackupHighlightVideoID: &bk, BackupRegionInfo: setAllow(setCountries("b", 20)...),
	}
	if MeetsCoverageTarget(m) {
		t.Fatal("pair of two small allow lists must not meet the target")
	}
	m.HighlightVideos = []VideoMetadata{{VideoID: alt, YouTubeRegionInfo: &RegionInfo{Blocked: []string{"DE"}}}}
	if !MeetsCoverageTarget(m) {
		t.Fatal("an alternate blocked only in one country must complete the set")
	}
}
