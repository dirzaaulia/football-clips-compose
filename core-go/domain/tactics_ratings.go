package domain

import (
	"fmt"
	"math"
	"sort"
	"strings"
	"time"
)

func buildPlayerRatings(rosters []RawRosterEntry, shots []ShotEvent, plays []RawPlayItem) []PlayerRatingItem {
	byKey := seedRosterPlayers(rosters)
	ensure := func(side, name string) *PlayerRatingItem {
		key := strings.ToLower(side + ":" + name)
		if it, ok := byKey[key]; ok {
			return it
		}
		it := &PlayerRatingItem{ID: name, Name: name, Side: side, Starter: true, Rating: 6.3}
		byKey[key] = it
		return it
	}
	applyShotContributions(shots, ensure)
	applyPlayContributions(plays, ensure)
	out := make([]PlayerRatingItem, 0, len(byKey))
	for _, it := range byKey {
		raw := 6.3 + float64(it.Goals)*1.1 + float64(it.Assists)*0.65 + it.XG*0.9 +
			float64(it.Shots)*0.08 + float64(it.Passes)*0.008 + float64(it.Tackles)*0.15 -
			float64(it.YellowCards)*0.35 - float64(it.RedCards)*1.4
		it.Rating = round1(clampFloat(raw, 4.5, 10.0))
		out = append(out, *it)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Rating > out[j].Rating })
	if len(out) > 24 {
		out = out[:24]
	}
	return out
}

func seedRosterPlayers(rosters []RawRosterEntry) map[string]*PlayerRatingItem {
	byKey := map[string]*PlayerRatingItem{}
	for _, r := range rosters {
		key := strings.ToLower(r.Side + ":" + r.Name)
		if r.Name == "" || byKey[key] != nil {
			continue
		}
		var jerseyPtr, posPtr *string
		if r.Jersey != "" {
			j := r.Jersey
			jerseyPtr = &j
		}
		if r.Position != "" {
			pos := r.Position
			posPtr = &pos
		}
		byKey[key] = &PlayerRatingItem{
			ID: nonEmptyStr(r.ID, r.Name), Name: r.Name, Jersey: jerseyPtr, Position: posPtr,
			Side: r.Side, Starter: r.Starter, Rating: 6.3,
		}
	}
	return byKey
}

func applyShotContributions(shots []ShotEvent, ensure func(string, string) *PlayerRatingItem) {
	for _, sh := range shots {
		if sh.Player == "" || sh.Player == "Unknown Player" {
			continue
		}
		it := ensure(sh.Side, sh.Player)
		it.Shots++
		it.XG = math.Round((it.XG+sh.XG)*100.0) / 100.0
		if sh.IsGoal {
			it.Goals++
		}
		if sh.Assist != nil && *sh.Assist != "" {
			ensure(sh.Side, *sh.Assist).Assists++
		}
	}
}

func applyPlayContributions(plays []RawPlayItem, ensure func(string, string) *PlayerRatingItem) {
	for _, p := range plays {
		if strings.TrimSpace(p.PlayerName) == "" {
			continue
		}
		it := ensure(p.Side, p.PlayerName)
		if containsAny(p.TypeText, "pass") {
			it.Passes++
		} else if containsAny(p.TypeText, "tackle", "interception", "clearance") {
			it.Tackles++
		} else if containsAny(p.TypeText, "red card") {
			it.RedCards++
		} else if containsAny(p.TypeText, "yellow card") {
			it.YellowCards++
		}
	}
}

// BuildDeterministicBrief computes a zero-hallucination brief directly from verified match metrics.
func BuildDeterministicBrief(t MatchTactics) AiTacticalBrief {
	headline := fmt.Sprintf("%s %d-%d %s: Tactical Breakdown", t.HomeTeam.Name, t.HomeTeam.Score, t.AwayTeam.Score, t.AwayTeam.Name)
	points := []string{
		fmt.Sprintf("Expected Goals (xG): %s %.2f vs %s %.2f (%d vs %d shots).",
			t.HomeTeam.Name, t.XGSummary.Home, t.AwayTeam.Name, t.XGSummary.Away, t.XGSummary.HomeShots, t.XGSummary.AwayShots),
	}
	if t.ZoneControl.Available {
		points = append(points, fmt.Sprintf("Zone 14 occupation tilted %.1f%% %s vs %.1f%% %s (Field tilt %.1f%%).",
			t.ZoneControl.Zone14HomePct, t.HomeTeam.Name, t.ZoneControl.Zone14AwayPct, t.AwayTeam.Name, t.ZoneControl.FieldTiltHomePct))
	}
	if len(t.PlayerRatings) > 0 {
		top := t.PlayerRatings[0]
		points = append(points, fmt.Sprintf("Match leader: %s (%.1f rating, %.2f xG).", top.Name, top.Rating, top.XG))
	}
	return AiTacticalBrief{
		Source:      "deterministic_grounded",
		Headline:    headline,
		Summary:     strings.Join(points, " "),
		KeyPoints:   points,
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
	}
}
