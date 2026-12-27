package domain

import (
	"math"
	"sort"
	"strconv"
	"strings"
)

func itoaSimple(v int) string {
	return strconv.Itoa(v)
}

func isPenaltyShotText(typeText, lowerFull string) bool {
	lowType := strings.ToLower(typeText)
	if strings.Contains(lowType, "penalty") {
		return !strings.Contains(lowerFull, "conceded")
	}
	return strings.Contains(lowerFull, "penalty kick") ||
		strings.Contains(lowerFull, "from the spot") ||
		strings.Contains(lowerFull, "converts the penalty") ||
		strings.Contains(lowerFull, "penalty saved") ||
		strings.Contains(lowerFull, "penalty missed")
}

// buildCumulativeXGRace produces a chronological step curve (0' -> maxMin) of cumulative estimated xG.
func buildCumulativeXGRace(shots []ShotEvent, maxMin int) []XGRacePoint {
	if len(shots) == 0 {
		return nil
	}
	sorted := make([]ShotEvent, len(shots))
	copy(sorted, shots)
	sort.Slice(sorted, func(i, j int) bool {
		if sorted[i].Period != sorted[j].Period {
			return sorted[i].Period < sorted[j].Period
		}
		return sorted[i].Minute < sorted[j].Minute
	})
	points := make([]XGRacePoint, 0, len(sorted)+2)
	points = append(points, XGRacePoint{Minute: 0, HomeXG: 0, AwayXG: 0})
	var hSum, aSum float64
	for _, s := range sorted {
		if s.Side == "away" {
			aSum += s.XG
		} else {
			hSum += s.XG
		}
		points = append(points, XGRacePoint{
			Minute: s.Minute,
			HomeXG: math.Round(hSum*100) / 100,
			AwayXG: math.Round(aSum*100) / 100,
		})
	}
	if maxMin < 90 {
		maxMin = 90
	}
	last := points[len(points)-1]
	if last.Minute < maxMin {
		points = append(points, XGRacePoint{Minute: maxMin, HomeXG: last.HomeXG, AwayXG: last.AwayXG})
	}
	return points
}

func accumulateShotXG(s *XGSummary, shot ShotEvent) {
	if shot.Side == "away" {
		s.Away += shot.XG
		s.AwayShots++
		if shot.IsOnTarget {
			s.AwayOnTarget++
		}
		if shot.IsBigChance {
			s.AwayBigChances++
		}
		return
	}
	s.Home += shot.XG
	s.HomeShots++
	if shot.IsOnTarget {
		s.HomeOnTarget++
	}
	if shot.IsBigChance {
		s.HomeBigChances++
	}
}

// momentumMaxMinute is the chart's last minute: >= 90, extended for added time, capped at 125.
func momentumMaxMinute(plays []RawPlayItem) int {
	maxMin := 90
	for _, p := range plays {
		if p.Minute > maxMin {
			maxMin = p.Minute
		}
	}
	return min(maxMin, 125)
}
