package domain

import (
	"math"
	"sort"
)

// PairChoice is the (primary, backup) selection that maximizes combined country coverage.
// Backup is nil when a single video already gives the best coverage.
type PairChoice struct {
	Primary     VideoCandidate
	Backup      *VideoCandidate
	CoveragePct float64
	BothEmbed   bool
}

type pairScore struct {
	coverage   float64
	embeddable int
	tierScore  int
	duration   int
}

func candidateRegion(c VideoCandidate) *RegionInfo {
	emb := c.IsEmbeddable
	return &RegionInfo{
		Allowed:         c.AllowedCountries,
		Blocked:         c.BlockedCountries,
		Embeddable:      &emb,
		WatchabilityPct: c.WatchabilityPct,
		Tier:            c.Tier,
		DurationSeconds: c.DurationSeconds,
	}
}

func scorePair(a VideoCandidate, b *VideoCandidate) pairScore {
	regions := []*RegionInfo{candidateRegion(a)}
	s := pairScore{embeddable: boolToInt(a.IsEmbeddable), tierScore: tierWeight(a.Tier), duration: a.DurationSeconds}
	if b != nil {
		regions = append(regions, candidateRegion(*b))
		s.embeddable += boolToInt(b.IsEmbeddable)
		s.tierScore += tierWeight(b.Tier)
		s.duration += b.DurationSeconds
	}
	s.coverage = math.Round(CombinedVideosWatchabilityPct(regions)*100) / 100
	return s
}

func tierWeight(tier int) int {
	if tier <= 0 {
		return 0
	}
	return 10 - tier
}

func boolToInt(v bool) int {
	if v {
		return 1
	}
	return 0
}

// betterPairScore orders by (1) country coverage, (2) embeddable count, (3) official tier, (4) duration.
func betterPairScore(a, b pairScore) bool {
	switch {
	case a.coverage != b.coverage:
		return a.coverage > b.coverage
	case a.embeddable != b.embeddable:
		return a.embeddable > b.embeddable
	case a.tierScore != b.tierScore:
		return a.tierScore > b.tierScore
	}
	return a.duration > b.duration
}

// BestPair picks the official (Tier > 0) primary and backup that maximize combined coverage.
// Country coverage has priority over embeddability; embeddable pairs win ties.
func BestPair(cands []VideoCandidate) (PairChoice, bool) {
	pool := make([]VideoCandidate, 0, len(cands))
	for _, c := range cands {
		if c.VideoID != "" && c.Tier > 0 {
			pool = append(pool, c)
		}
	}
	if len(pool) == 0 {
		return PairChoice{}, false
	}
	best, bestScore := PairChoice{Primary: pool[0]}, scorePair(pool[0], nil)
	for i := range pool {
		for j := range pool {
			if i == j {
				continue
			}
			if s := scorePair(pool[i], &pool[j]); betterPairScore(s, bestScore) {
				best, bestScore = PairChoice{Primary: pool[i], Backup: &pool[j]}, s
			}
		}
		if s := scorePair(pool[i], nil); betterPairScore(s, bestScore) {
			best, bestScore = PairChoice{Primary: pool[i]}, s
		}
	}
	orderPair(&best)
	best.CoveragePct = bestScore.coverage
	best.BothEmbed = bestScore.embeddable == 1+boolToInt(best.Backup != nil) && best.Primary.IsEmbeddable
	return best, true
}

// orderPair puts the video most users can embed first, because the player starts with the primary
// and only switches to the backup when the primary is blocked or not embeddable.
func orderPair(p *PairChoice) {
	if p.Backup == nil {
		return
	}
	a, b := p.Primary, *p.Backup
	swap := false
	switch {
	case a.IsEmbeddable != b.IsEmbeddable:
		swap = b.IsEmbeddable
	default:
		swap = CalculateWorldwideWatchability(candidateRegion(b)) > CalculateWorldwideWatchability(candidateRegion(a))
	}
	if swap {
		p.Primary, p.Backup = b, &a
	}
}

// RankComplementary orders official candidates by how much they add to the regions already covered:
// combined country coverage first, then embeddable, then official tier, then duration.
// Candidates that add neither countries nor (when needEmbed) an embeddable video are dropped.
func RankComplementary(existing []*RegionInfo, cands []VideoCandidate, needEmbed bool) []VideoCandidate {
	type ranked struct {
		cand  VideoCandidate
		score pairScore
	}
	var out []ranked
	for _, c := range cands {
		if c.VideoID == "" || c.Tier <= 0 {
			continue
		}
		reg := candidateRegion(c)
		if CountNewlyCoveredAcrossSet(existing, reg) == 0 && (!needEmbed || !c.IsEmbeddable) {
			continue
		}
		withCand := append(append([]*RegionInfo{}, existing...), reg)
		s := pairScore{
			coverage:   math.Round(CombinedVideosWatchabilityPct(withCand)*100) / 100,
			embeddable: boolToInt(c.IsEmbeddable),
			tierScore:  tierWeight(c.Tier),
			duration:   c.DurationSeconds,
		}
		out = append(out, ranked{cand: c, score: s})
	}
	sort.SliceStable(out, func(i, j int) bool { return betterPairScore(out[i].score, out[j].score) })
	res := make([]VideoCandidate, len(out))
	for i := range out {
		res[i] = out[i].cand
	}
	return res
}

// IsCoverageComplete is the COMPLETE terminal state: the linked primary (+ backup) already covers
// >= 99.9% of countries and a confirmed embeddable video exists, so no further search can improve it.
func (m Match) IsCoverageComplete() bool {
	if m.HighlightVideoID == nil || *m.HighlightVideoID == "" || m.RegionInfo == nil {
		return false
	}
	return !m.HasGeoDeficit() && !m.HasEmbedDeficit()
}
