package espn

import (
	"fmt"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type ratioStatPair struct {
	numKey string
	denKey string
}

var pctRatioPairs = map[string]ratioStatPair{
	"passpct":     {numKey: "accuratepasses", denKey: "totalpasses"},
	"shotpct":     {numKey: "shotsontarget", denKey: "totalshots"},
	"crosspct":    {numKey: "accuratecrosses", denKey: "totalcrosses"},
	"longballpct": {numKey: "accuratelongballs", denKey: "totallongballs"},
	"tacklepct":   {numKey: "effectivetackles", denKey: "totaltackles"},
}

// normalizePercentStats converts ESPN 0..1 ratio stats (such as passPct=0.9 or shotPct=0.2)
// into accurate percentage displays (e.g. "86.9%", "22.2%"), leaving possessionPct untouched.
func normalizePercentStats(stats []domain.RawTeamStat) {
	byKey := make(map[string]domain.RawTeamStat, len(stats))
	for _, s := range stats {
		byKey[strings.ToLower(strings.TrimSpace(s.Key))] = s
	}
	for i := range stats {
		lk := strings.ToLower(strings.TrimSpace(stats[i].Key))
		if lk == "possessionpct" || !isRatioPctKey(lk) {
			continue
		}
		pair, hasPair := pctRatioPairs[lk]
		stats[i].HomeDisplay, stats[i].HomeValue = formatNormalizedPct(
			stats[i].HomeDisplay, stats[i].HomeValue, byKey, pair, hasPair, true,
		)
		stats[i].AwayDisplay, stats[i].AwayValue = formatNormalizedPct(
			stats[i].AwayDisplay, stats[i].AwayValue, byKey, pair, hasPair, false,
		)
	}
}

func isRatioPctKey(lowerKey string) bool {
	return strings.HasSuffix(lowerKey, "pct") || strings.Contains(lowerKey, "percentage")
}

func formatNormalizedPct(
	disp string,
	num *float64,
	byKey map[string]domain.RawTeamStat,
	pair ratioStatPair,
	hasPair bool,
	isHome bool,
) (string, *float64) {
	if strings.Contains(disp, "%") {
		return disp, num
	}
	if hasPair {
		if pct, ok := computePairPct(byKey, pair, isHome); ok {
			val := pct
			return fmt.Sprintf("%.1f%%", pct), &val
		}
	}
	if num != nil && *num > 0 && *num <= 1.0 {
		pct := *num * 100.0
		return fmt.Sprintf("%.0f%%", pct), &pct
	}
	if num != nil && *num == 0 && strings.TrimSpace(disp) != "" {
		zero := 0.0
		return "0%", &zero
	}
	return disp, num
}

func computePairPct(byKey map[string]domain.RawTeamStat, pair ratioStatPair, isHome bool) (float64, bool) {
	numStat, okN := byKey[pair.numKey]
	denStat, okD := byKey[pair.denKey]
	if !okN || !okD {
		return 0, false
	}
	var nPtr, dPtr *float64
	if isHome {
		nPtr, dPtr = numStat.HomeValue, denStat.HomeValue
	} else {
		nPtr, dPtr = numStat.AwayValue, denStat.AwayValue
	}
	if nPtr == nil || dPtr == nil || *dPtr <= 0 || *nPtr < 0 || *nPtr > *dPtr {
		return 0, false
	}
	return (*nPtr / *dPtr) * 100.0, true
}
