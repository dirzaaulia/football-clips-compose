package domain

import (
	"fmt"
	"strings"
	"time"
)

// KeyFootballMarkets defines tier 1 high-density global audience countries.
var KeyFootballMarkets = map[string]struct{}{
	"ID": {}, "MY": {}, "TH": {}, "VN": {}, "SG": {}, "PH": {},
	"GB": {}, "ES": {}, "DE": {}, "IT": {}, "FR": {}, "PT": {}, "NL": {}, "TR": {},
	"BR": {}, "AR": {}, "CO": {}, "CL": {}, "UY": {}, "US": {}, "MX": {},
	"SA": {}, "AE": {}, "NG": {}, "EG": {}, "ZA": {}, "GH": {}, "KE": {}, "MA": {},
}

// IsTargetMarketCatered returns true if primary audience markets can stream the video.
func IsTargetMarketCatered(reg *RegionInfo) bool {
	if reg == nil {
		return true
	}
	if len(reg.Blocked) > 0 {
		for _, b := range reg.Blocked {
			if _, exists := KeyFootballMarkets[strings.ToUpper(b)]; exists {
				return false
			}
		}
	}
	if len(reg.Allowed) > 0 {
		for _, a := range reg.Allowed {
			if _, exists := KeyFootballMarkets[strings.ToUpper(a)]; exists {
				return true
			}
		}
		return false
	}
	return true
}

// CalculateWorldwideWatchability calculates global availability percentage (0.0 to 100.0).
func CalculateWorldwideWatchability(reg *RegionInfo) float64 {
	if reg == nil {
		return 100.0
	}
	const totalCountries = 249.0
	if len(reg.Allowed) > 0 {
		pct := float64(len(reg.Allowed)) / totalCountries * 100.0
		if pct > 100.0 {
			return 100.0
		}
		return pct
	}
	if len(reg.Blocked) > 0 {
		avail := totalCountries - float64(len(reg.Blocked))
		if avail < 0 {
			avail = 0
		}
		return avail / totalCountries * 100.0
	}
	if reg.WatchabilityPct > 0 {
		return reg.WatchabilityPct
	}
	return 100.0
}

// IsCountryAllowed reports whether a given ISO-2 country code can watch the video.
func IsCountryAllowed(reg *RegionInfo, country string) bool {
	if reg == nil || country == "" {
		return true
	}
	code := strings.ToUpper(strings.TrimSpace(country))
	if len(reg.Allowed) > 0 {
		for _, a := range reg.Allowed {
			if strings.ToUpper(a) == code {
				return true
			}
		}
		return false
	}
	for _, b := range reg.Blocked {
		if strings.ToUpper(b) == code {
			return false
		}
	}
	return true
}

// HasBlockedCountries returns true if the video has any geo restrictions.
func HasBlockedCountries(reg *RegionInfo) bool {
	if reg == nil {
		return false
	}
	if len(reg.Blocked) > 0 {
		return true
	}
	if len(reg.Allowed) > 0 && len(reg.Allowed) < 249 {
		return true
	}
	return reg.WatchabilityPct > 0 && reg.WatchabilityPct < 99.9
}

// CombinedWatchabilityPct computes exact union watchability percentage across Primary U Backup.
func CombinedWatchabilityPct(primary, backup *RegionInfo) float64 {
	const total = 249.0
	if primary == nil {
		return 0.0
	}
	if !HasBlockedCountries(primary) {
		return 100.0
	}
	if backup == nil {
		return CalculateWorldwideWatchability(primary)
	}
	if !HasBlockedCountries(backup) {
		return 100.0
	}
	if len(primary.Blocked) > 0 {
		remaining := 0
		for _, c := range primary.Blocked {
			if !IsCountryAllowed(backup, c) {
				remaining++
			}
		}
		avail := total - float64(remaining)
		if avail < 0 {
			avail = 0
		}
		return avail / total * 100.0
	}
	if len(primary.Allowed) > 0 && len(backup.Allowed) > 0 {
		union := make(map[string]struct{}, len(primary.Allowed)+len(backup.Allowed))
		for _, c := range primary.Allowed {
			union[strings.ToUpper(c)] = struct{}{}
		}
		for _, c := range backup.Allowed {
			union[strings.ToUpper(c)] = struct{}{}
		}
		if float64(len(union)) >= total {
			return 100.0
		}
		return float64(len(union)) / total * 100.0
	}
	if len(primary.Allowed) > 0 && len(backup.Blocked) > 0 {
		return CombinedWatchabilityPct(backup, primary)
	}
	p := CalculateWorldwideWatchability(primary)
	b := CalculateWorldwideWatchability(backup)
	if b > p {
		return b
	}
	return p
}

// CountNewlyCoveredCountries returns how many countries blocked by primary are unlocked by candidate.
func CountNewlyCoveredCountries(primary, candidate *RegionInfo) int {
	if primary == nil || candidate == nil || !HasBlockedCountries(primary) {
		return 0
	}
	if !HasBlockedCountries(candidate) {
		if len(primary.Blocked) > 0 {
			return len(primary.Blocked)
		}
		if len(primary.Allowed) > 0 && len(primary.Allowed) < 249 {
			return 249 - len(primary.Allowed)
		}
		return int((100.0 - CalculateWorldwideWatchability(primary)) / 100.0 * 249.0)
	}
	if len(primary.Blocked) > 0 {
		unlocked := 0
		for _, c := range primary.Blocked {
			if IsCountryAllowed(candidate, c) {
				unlocked++
			}
		}
		return unlocked
	}
	if len(primary.Allowed) > 0 && len(candidate.Allowed) > 0 {
		pSet := make(map[string]struct{}, len(primary.Allowed))
		for _, c := range primary.Allowed {
			pSet[strings.ToUpper(c)] = struct{}{}
		}
		unlocked := 0
		for _, c := range candidate.Allowed {
			if _, ok := pSet[strings.ToUpper(c)]; !ok {
				unlocked++
			}
		}
		return unlocked
	}
	if len(primary.Allowed) > 0 && len(candidate.Blocked) > 0 {
		bSet := make(map[string]struct{}, len(candidate.Blocked))
		for _, c := range candidate.Blocked {
			bSet[strings.ToUpper(c)] = struct{}{}
		}
		candAvail := 249 - len(bSet)
		overlap := 0
		for _, c := range primary.Allowed {
			if _, blocked := bSet[strings.ToUpper(c)]; !blocked {
				overlap++
			}
		}
		if candAvail > overlap {
			return candAvail - overlap
		}
	}
	return 0
}

// CheckMatchTargetMarketCutoff determines if match should be permanently marked terminal.
func CheckMatchTargetMarketCutoff(m Match, now time.Time, sweepCount int) (bool, string) {
	if m.RegionInfo != nil && m.RegionInfo.Terminal {
		return true, "Already marked terminal"
	}
	ageHours := now.Sub(m.UTCDate).Hours()
	ageDays := ageHours / 24.0

	// Invariant: Matches under 3 days old (72 hours) must NEVER be marked terminal exhausted.
	// Official clubs and licensed broadcasters upload extended highlights and worldwide versions
	// between 12 hours and 48 hours post-match due to local broadcast embargo windows.
	if ageDays < 3.0 {
		return false, fmt.Sprintf("Active grace period: age %.1fd (<3.0d), sweeps %d (protected from exhaustion)", ageDays, sweepCount)
	}

	if IsPriorityWeek(m.UTCDate, now) {
		return false, fmt.Sprintf("Priority week: sweeps %d (protected from exhaustion)", sweepCount)
	}

	// Between 3 and 14 days, require at least 8 sweeps before considering exhausted
	if ageDays < 14.0 && sweepCount < 8 {
		return false, fmt.Sprintf("Active Tier 1: age %.1fd (<14d), sweeps %d/8", ageDays, sweepCount)
	}

	// Cutoff: match completed over 14 days ago with at least 6 sweeps, OR over 3 days ago with >= 8 sweeps
	if (sweepCount >= 6 && ageDays >= 14.0) || sweepCount >= 8 {
		return true, fmt.Sprintf("Exhausted: %d sweeps across official channels and match completed %.1f days ago", sweepCount, ageDays)
	}

	return false, fmt.Sprintf("Active: sweeps %d/8, age %.1fd", sweepCount, ageDays)
}
