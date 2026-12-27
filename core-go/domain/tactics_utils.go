package domain

import (
	"fmt"
	"math"
	"strings"
)

func buildTeamStats(raw []RawTeamStat) []TeamStatRow {
	out := make([]TeamStatRow, 0, len(raw))
	for _, s := range raw {
		if s.Key == "" || (s.HomeDisplay == "" && s.AwayDisplay == "") {
			continue
		}
		out = append(out, TeamStatRow{
			Key: s.Key, Label: nonEmptyStr(s.Label, s.Key), HomeValue: s.HomeDisplay, AwayValue: s.AwayDisplay,
			HomeNumeric: s.HomeValue, AwayNumeric: s.AwayValue,
		})
	}
	return out
}

func estimateXGFromBoxscore(stats []RawTeamStat) XGSummary {
	var hShots, aShots, hSot, aSot float64
	for _, s := range stats {
		switch strings.ToLower(s.Key) {
		case "totalshots", "shots":
			if s.HomeValue != nil {
				hShots = *s.HomeValue
			}
			if s.AwayValue != nil {
				aShots = *s.AwayValue
			}
		case "shotsontarget":
			if s.HomeValue != nil {
				hSot = *s.HomeValue
			}
			if s.AwayValue != nil {
				aSot = *s.AwayValue
			}
		}
	}
	hXG := math.Max(0, hSot)*0.15 + math.Max(0, hShots-hSot)*0.045
	aXG := math.Max(0, aSot)*0.15 + math.Max(0, aShots-aSot)*0.045
	return XGSummary{
		Home: math.Round(hXG*100.0) / 100.0, Away: math.Round(aXG*100.0) / 100.0,
		HomeShots: int(hShots), AwayShots: int(aShots),
		HomeOnTarget: int(hSot), AwayOnTarget: int(aSot), IsEstimated: true,
	}
}

func resolveDataTier(heat []HeatmapPoint, shots []ShotEvent, stats []TeamStatRow) TacticsDataTier {
	if len(heat) >= 15 || len(shots) >= 3 {
		return Tier1Spatial
	}
	if len(stats) >= 2 {
		return Tier2Boxscore
	}
	return Tier3Basic
}

func isGoalPlay(p RawPlayItem) bool {
	if p.ScoringPlay {
		return true
	}
	combined := strings.ToLower(p.TypeText + " " + p.TypeCode)
	if strings.Contains(combined, "goal kick") || strings.Contains(combined, "goalkeeper") {
		return false
	}
	return strings.Contains(combined, "goal")
}

func isShotPlay(p RawPlayItem) bool {
	if isGoalPlay(p) {
		return true
	}
	combined := strings.ToLower(p.TypeText + " " + p.TypeCode)
	if strings.Contains(combined, "goal kick") || strings.Contains(combined, "kickoff") ||
		strings.Contains(combined, "corner") || strings.Contains(combined, "free kick") ||
		strings.Contains(combined, "goalkeeper") {
		return false
	}
	return strings.Contains(combined, "shot") || strings.Contains(combined, "attempt")
}

func momentumWeight(p RawPlayItem) float64 {
	if isGoalPlay(p) {
		return 1.6
	}
	if isShotPlay(p) {
		return 1.1
	}
	if containsAny(p.TypeText, "corner", "free kick", "key pass") {
		return 0.75
	}
	return 0.25
}

func resolveShotOutcome(isGoal bool, txt string) string {
	switch {
	case isGoal:
		return "goal"
	case strings.Contains(txt, "saved") || strings.Contains(txt, "parried"):
		return "saved"
	case strings.Contains(txt, "blocked"):
		return "blocked"
	case strings.Contains(txt, "woodwork") || strings.Contains(txt, "post") || strings.Contains(txt, "bar"):
		return "woodwork"
	default:
		return "off_target"
	}
}

func resolveBodyPart(txt string) string {
	switch {
	case strings.Contains(txt, "head"):
		return "header"
	case strings.Contains(txt, "left"):
		return "left_foot"
	case strings.Contains(txt, "right"):
		return "right_foot"
	default:
		return ""
	}
}

func toKeyTacticalEvent(p RawPlayItem, xg *float64) KeyTacticalEvent {
	var assist *string
	var fx, fy *float64
	if strings.TrimSpace(p.AssistName) != "" {
		a := strings.TrimSpace(p.AssistName)
		assist = &a
	}
	if p.HasCoords {
		vx, vy := round1(p.X), round1(p.Y)
		fx, fy = &vx, &vy
	}
	return KeyTacticalEvent{
		ID: p.ID, Minute: p.Minute, Clock: p.Clock, Period: p.Period, Side: p.Side,
		Type: p.TypeCode, TypeText: p.TypeText, Player: defaultPlayer(p.PlayerName),
		Assist: assist, Text: p.Text, X: fx, Y: fy, XG: xg,
	}
}

func containsAny(s string, subs ...string) bool {
	low := strings.ToLower(s)
	for _, sub := range subs {
		if strings.Contains(low, sub) {
			return true
		}
	}
	return false
}

func formatBinLabel(idx int) string {
	start := idx * 5
	return fmt.Sprintf("%d-%d'", start, start+5)
}

func defaultPlayer(s string) string {
	if strings.TrimSpace(s) == "" {
		return "Unknown Player"
	}
	return strings.TrimSpace(s)
}

func nonEmptyStr(a, b string) string {
	if strings.TrimSpace(a) != "" {
		return strings.TrimSpace(a)
	}
	return strings.TrimSpace(b)
}

func round1(v float64) float64 { return math.Round(v*10.0) / 10.0 }

func clampInt(v, minV, maxV int) int {
	if v < minV {
		return minV
	}
	if v > maxV {
		return maxV
	}
	return v
}
