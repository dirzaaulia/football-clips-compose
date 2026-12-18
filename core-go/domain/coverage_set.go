package domain

const (
	// MaxCoverageSet is the most videos kept per match: primary, backup and the alternates that open more countries.
	MaxCoverageSet = 8
	// minNewCountries is how many countries an alternate must open to be worth a slot.
	minNewCountries = 3
	setTargetPct    = 99.0
)

// MatchRegions returns the region data of every video linked to the match (primary, backup and alternates).
// Videos without region data are left out: unknown reach is never counted as coverage.
func MatchRegions(m Match) []*RegionInfo {
	var out []*RegionInfo
	seen := map[string]struct{}{}
	add := func(id string, reg *RegionInfo) {
		if id == "" || reg == nil {
			return
		}
		if _, dup := seen[id]; dup {
			return
		}
		seen[id] = struct{}{}
		out = append(out, reg)
	}
	if m.HighlightVideoID != nil {
		add(*m.HighlightVideoID, m.RegionInfo)
	}
	if m.BackupHighlightVideoID != nil {
		add(*m.BackupHighlightVideoID, m.BackupRegionInfo)
	}
	for _, v := range m.HighlightVideos {
		add(v.VideoID, v.YouTubeRegionInfo)
	}
	return out
}

// SetCoveragePct is the share of countries where at least one linked video can be watched.
func SetCoveragePct(m Match) float64 {
	return CombinedVideosWatchabilityPct(MatchRegions(m))
}

// MeetsCoverageTarget reports whether the whole set of linked videos reaches the worldwide target.
// A viewer is served by the best video for their country, so the union is what counts, not the pair.
func MeetsCoverageTarget(m Match) bool {
	return hasPrimary(m) && m.RegionInfo != nil && SetCoveragePct(m) >= setTargetPct
}

// SelectAlternates picks, greedily, the videos that open the most countries not yet covered by existing,
// until the target is reached, the set is full or no video opens at least minNewCountries more countries.
// Ties go to the embeddable video, then the better tier. The input order breaks remaining ties.
func SelectAlternates(existing []*RegionInfo, cands []VideoCandidate, room int) []VideoCandidate {
	covered := append([]*RegionInfo{}, existing...)
	left := append([]VideoCandidate{}, cands...)
	var picked []VideoCandidate
	for len(picked) < room && CombinedVideosWatchabilityPct(covered) < setTargetPct {
		best, gain := -1, 0
		for i, c := range left {
			if c.VideoID == "" || c.Tier <= 0 {
				continue
			}
			g := CountNewlyCoveredAcrossSet(covered, candidateRegion(c))
			if g > gain || (g == gain && g >= minNewCountries && best >= 0 && betterTieBreak(c, left[best])) {
				best, gain = i, g
			}
		}
		if best < 0 || gain < minNewCountries {
			break
		}
		picked = append(picked, left[best])
		covered = append(covered, candidateRegion(left[best]))
		left = append(left[:best], left[best+1:]...)
	}
	return picked
}

func betterTieBreak(a, b VideoCandidate) bool {
	if a.IsEmbeddable != b.IsEmbeddable {
		return a.IsEmbeddable
	}
	return tierWeight(a.Tier) > tierWeight(b.Tier)
}
