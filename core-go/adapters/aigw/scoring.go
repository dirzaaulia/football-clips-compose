package aigw

import (
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func scoreDeterministicCandidate(cand domain.VideoCandidate) float64 {
	tLower := strings.ToLower(cand.Title)
	candReg := &domain.RegionInfo{
		Allowed:         cand.AllowedCountries,
		Blocked:         cand.BlockedCountries,
		WatchabilityPct: cand.WatchabilityPct,
	}
	score := cand.WatchabilityPct
	if domain.IsTargetMarketCatered(candReg) {
		score += 15.0
	}
	if cand.IsEmbeddable {
		score += 25.0
	}
	if cand.Tier == 1 {
		score += 20.0
	} else if cand.Tier == 2 {
		score += 10.0
	}
	if cand.DurationSeconds >= 90 && cand.DurationSeconds <= 900 {
		score += 10.0
	} else if cand.DurationSeconds > 900 {
		score -= 15.0
	}
	if strings.Contains(tLower, "best") || strings.Contains(tLower, "build-up") || strings.Contains(tLower, "preview") {
		score -= 50.0
	}
	return score
}

func isPreMatchOrNonHighlight(tLower string) bool {
	blocked := []string{
		"final touches", "before hosting", "before facing", "ahead of",
		"training", "entrenamiento", "rondo", "inside training", "behind the scenes",
		"build-up", "build up", "preview", "pre-match", "prematch",
		"press conference", "rueda de prensa", "convocatoria", "squad list",
		"warm up", "warmup", "arrival", "llegada", "podcast", "watchalong", "fan react",
		"efootball", "simulation", "simulated", "gameplay", "game play",
		"ea sports fc", "fc 24", "fc 25", "fc 26", "fc 27", "fifa", "pes",
	}
	for _, term := range blocked {
		if strings.Contains(tLower, term) {
			return true
		}
	}
	return false
}
