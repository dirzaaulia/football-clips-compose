package espn

import (
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type rawSummaryTeamStat struct {
	Name         string `json:"name"`
	Label        string `json:"label"`
	DisplayValue string `json:"displayValue"`
}

type rawSummaryBoxTeam struct {
	HomeAway string `json:"homeAway"`
	Team     struct {
		ID string `json:"id"`
	} `json:"team"`
	Statistics []rawSummaryTeamStat `json:"statistics"`
}

type alignedStatPair struct {
	label, homeDisp, awayDisp string
	homeVal, awayVal          *float64
}

func resolveBoxscoreSide(t rawSummaryBoxTeam, idx, totalTeams int, homeTeamID, awayTeamID string) string {
	if strings.EqualFold(t.HomeAway, "home") || (homeTeamID != "" && t.Team.ID == homeTeamID) {
		return "home"
	}
	if strings.EqualFold(t.HomeAway, "away") || (awayTeamID != "" && t.Team.ID == awayTeamID) {
		return "away"
	}
	if totalTeams == 2 {
		if idx == 0 {
			return "home"
		}
		return "away"
	}
	return ""
}

func extractAlignedTeamStats(summary *rawEspnSummaryDoc, homeTeamID, awayTeamID string) []domain.RawTeamStat {
	if len(summary.Boxscore.Teams) == 0 {
		return nil
	}
	orderedKeys := []string{}
	byKey := map[string]*alignedStatPair{}
	total := len(summary.Boxscore.Teams)
	for idx, t := range summary.Boxscore.Teams {
		side := resolveBoxscoreSide(t, idx, total, homeTeamID, awayTeamID)
		if side == "" {
			continue
		}
		collectTeamStatsInto(t.Statistics, side == "home", &orderedKeys, byKey)
	}
	return finalizeAlignedStats(orderedKeys, byKey)
}

func collectTeamStatsInto(
	stats []rawSummaryTeamStat,
	isHome bool,
	orderedKeys *[]string,
	byKey map[string]*alignedStatPair,
) {
	for _, st := range stats {
		key := nonEmptyStr(st.Name, st.Label)
		if key == "" {
			continue
		}
		pair, exists := byKey[key]
		if !exists {
			pair = &alignedStatPair{label: nonEmptyStr(st.Label, key)}
			byKey[key] = pair
			*orderedKeys = append(*orderedKeys, key)
		}
		if isHome {
			pair.homeDisp, pair.homeVal = st.DisplayValue, parseStatFloat(st.DisplayValue)
		} else {
			pair.awayDisp, pair.awayVal = st.DisplayValue, parseStatFloat(st.DisplayValue)
		}
	}
}

func finalizeAlignedStats(orderedKeys []string, byKey map[string]*alignedStatPair) []domain.RawTeamStat {
	out := make([]domain.RawTeamStat, 0, len(orderedKeys))
	for _, k := range orderedKeys {
		p := byKey[k]
		out = append(out, domain.RawTeamStat{
			Key: k, Label: p.label, HomeDisplay: p.homeDisp, AwayDisplay: p.awayDisp,
			HomeValue: p.homeVal, AwayValue: p.awayVal,
		})
	}
	normalizePercentStats(out)
	return out
}
