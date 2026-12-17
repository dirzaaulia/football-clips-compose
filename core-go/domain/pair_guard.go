package domain

const pairTolerance = 0.01

// LowersPairCoverage reports whether promoting cand to primary would reduce what primary plus backup cover,
// even with the best of the old primary or old backup as its partner.
func LowersPairCoverage(m Match, cand VideoCandidate) bool {
	if !hasPrimary(m) || m.RegionInfo == nil {
		return false
	}
	next := candidateRegion(cand)
	best := max(CombinedWatchabilityPct(next, m.BackupRegionInfo), CombinedWatchabilityPct(next, m.RegionInfo))
	return best < CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo)-pairTolerance
}

// ShouldDemotePrimary reports whether the old primary is a better partner for the new one than the current
// backup. A perfect embeddable primary needs no partner.
func ShouldDemotePrimary(m Match, newID string, newReg *RegionInfo) bool {
	if !hasPrimary(m) || *m.HighlightVideoID == newID || m.RegionInfo == nil || newReg == nil {
		return false
	}
	if isEmbeddableRegion(newReg) && CalculateWorldwideWatchability(newReg) >= 99.9 {
		return false
	}
	withOld := CombinedWatchabilityPct(newReg, m.RegionInfo)
	if m.BackupRegionInfo == nil {
		return withOld > CalculateWorldwideWatchability(newReg)+pairTolerance
	}
	return withOld > CombinedWatchabilityPct(newReg, m.BackupRegionInfo)+pairTolerance
}

func isEmbeddableRegion(r *RegionInfo) bool {
	return r != nil && r.Embeddable != nil && *r.Embeddable
}
