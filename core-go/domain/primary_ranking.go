package domain

import (
	"math"
	"sort"
)

// RankPrimary orders primary candidates by country coverage, then embeddable, official tier and duration,
// so verification starts with the video that serves the most viewers.
func RankPrimary(cands []VideoCandidate) []VideoCandidate {
	out := append([]VideoCandidate(nil), cands...)
	score := func(c VideoCandidate) pairScore {
		return pairScore{
			coverage:   math.Round(CalculateWorldwideWatchability(candidateRegion(c))*100) / 100,
			embeddable: boolToInt(c.IsEmbeddable),
			tierScore:  tierWeight(c.Tier),
			duration:   c.DurationSeconds,
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return betterPairScore(score(out[i]), score(out[j])) })
	return out
}
