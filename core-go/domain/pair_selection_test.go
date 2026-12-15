package domain

import "testing"

func cand(id string, tier int, emb bool, allowed []string, blocked []string) VideoCandidate {
	return VideoCandidate{VideoID: id, Tier: tier, IsEmbeddable: emb, AllowedCountries: allowed, BlockedCountries: blocked}
}

func TestBestPairPrefersCoverageOverEmbeddable(t *testing.T) {
	cands := []VideoCandidate{
		cand("gb", 2, true, []string{"GB", "IE"}, nil),
		cand("id", 2, true, []string{"ID"}, nil),
		cand("ww", 1, false, nil, nil),
	}
	got, ok := BestPair(cands)
	if !ok || got.CoveragePct < 99.9 {
		t.Fatalf("expected worldwide coverage, got %+v", got)
	}
	if got.Primary.VideoID != "ww" && (got.Backup == nil || got.Backup.VideoID != "ww") {
		t.Fatalf("the worldwide video must be part of the pair, got %+v", got)
	}
}

func TestBestPairCombinesRegionalVideos(t *testing.T) {
	cands := []VideoCandidate{
		cand("a", 2, true, []string{"GB", "IE", "US"}, nil),
		cand("b", 2, true, []string{"ID", "MY"}, nil),
		cand("c", 2, true, []string{"GB"}, nil),
	}
	got, _ := BestPair(cands)
	if got.Backup == nil || got.Primary.VideoID == got.Backup.VideoID {
		t.Fatalf("expected a pair, got %+v", got)
	}
	ids := map[string]bool{got.Primary.VideoID: true, got.Backup.VideoID: true}
	if !ids["a"] || !ids["b"] {
		t.Fatalf("expected a+b, got %v", ids)
	}
}

func TestBestPairIgnoresUnofficialAndEmpty(t *testing.T) {
	if _, ok := BestPair([]VideoCandidate{cand("x", 0, true, nil, nil)}); ok {
		t.Fatal("tier 0 must never be selected")
	}
	if _, ok := BestPair(nil); ok {
		t.Fatal("no candidates must yield no pair")
	}
}

func TestBestPairTiebreakEmbeddable(t *testing.T) {
	got, _ := BestPair([]VideoCandidate{cand("n", 1, false, nil, nil), cand("e", 1, true, nil, nil)})
	if got.Primary.VideoID != "e" {
		t.Fatalf("embeddable should win a coverage tie, got %s", got.Primary.VideoID)
	}
}

func TestRankComplementaryOrdersByAddedCoverage(t *testing.T) {
	primary := &RegionInfo{Allowed: []string{"GB", "IE"}}
	cands := []VideoCandidate{
		cand("small", 2, true, []string{"GB", "ID"}, nil),
		cand("big", 2, true, []string{"ID", "MY", "SG", "US"}, nil),
		cand("same", 2, true, []string{"GB"}, nil),
		cand("pirate", 0, true, nil, nil),
	}
	got := RankComplementary([]*RegionInfo{primary}, cands, false)
	if len(got) != 2 || got[0].VideoID != "big" || got[1].VideoID != "small" {
		t.Fatalf("unexpected ranking: %+v", got)
	}
}

func TestIsCoverageCompleteStopsSearching(t *testing.T) {
	id := "v1"
	emb := true
	m := Match{HighlightVideoID: &id, RegionInfo: &RegionInfo{Embeddable: &emb, WatchabilityPct: 100}}
	if !m.IsCoverageComplete() || m.NeedsHighlight() {
		t.Fatal("a worldwide embeddable highlight must be terminal")
	}
	m.RegionInfo = &RegionInfo{Embeddable: &emb, Allowed: []string{"GB"}}
	if m.IsCoverageComplete() {
		t.Fatal("a geo-limited primary without backup is not complete")
	}
}
