package domain

import (
	"fmt"
	"sort"
	"strings"
)

func buildHeatmapPoints(plays []RawPlayItem) []HeatmapPoint {
	out := make([]HeatmapPoint, 0, len(plays))
	for _, p := range plays {
		if !p.HasCoords {
			continue
		}
		w := 0.45
		if p.ScoringPlay {
			w = 1.0
		} else if isShotPlay(p) {
			w = 0.85
		} else if containsAny(p.TypeText, "corner", "free kick", "key pass", "tackle") {
			w = 0.65
		}
		out = append(out, HeatmapPoint{
			X: round1(p.X), Y: round1(p.Y), Side: p.Side, Weight: w, Minute: p.Minute,
		})
	}
	return out
}

type zoneCellCounts struct{ home, away int }

type zoneGridTotals struct {
	grid   [][]zoneCellCounts
	ftHome int
	ftAway int
	z14H   int
	z14A   int
	total  int
}

func accumulateZoneGrid(plays []RawPlayItem) zoneGridTotals {
	grid := make([][]zoneCellCounts, 6)
	for c := 0; c < 6; c++ {
		grid[c] = make([]zoneCellCounts, 3)
	}
	res := zoneGridTotals{grid: grid}
	for _, p := range plays {
		if !p.HasCoords {
			continue
		}
		recordZonePlay(&res, p)
	}
	return res
}

func recordZonePlay(res *zoneGridTotals, p RawPlayItem) {
	col := clampInt(int(p.X/16.6667), 0, 5)
	row := clampInt(int(p.Y/33.3334), 0, 2)
	res.total++
	if p.Side == "away" {
		res.grid[col][row].away++
		if p.X <= 33.4 {
			res.ftAway++
		}
		if col == 1 && row == 1 {
			res.z14A++
		}
		return
	}
	res.grid[col][row].home++
	if p.X >= 66.6 {
		res.ftHome++
	}
	if col == 4 && row == 1 {
		res.z14H++
	}
}

func buildZoneCells(grid [][]zoneCellCounts) []ZoneCell {
	cells := make([]ZoneCell, 0, 18)
	for c := 0; c < 6; c++ {
		for r := 0; r < 3; r++ {
			tot := grid[c][r].home + grid[c][r].away
			share := 50.0
			if tot > 0 {
				share = round1((float64(grid[c][r].home) / float64(tot)) * 100.0)
			}
			lbl := fmt.Sprintf("Z%d-%d", c+1, r+1)
			if c == 4 && r == 1 {
				lbl = "Home Zone 14"
			} else if c == 1 && r == 1 {
				lbl = "Away Zone 14"
			}
			isZ14 := (c == 4 && r == 1) || (c == 1 && r == 1)
			cells = append(cells, ZoneCell{Col: c, Row: r, Label: lbl, HomeShare: share, EventsCount: tot, IsZone14: isZ14})
		}
	}
	return cells
}

func buildZoneControl(plays []RawPlayItem) ZoneControl {
	acc := accumulateZoneGrid(plays)
	if acc.total < 10 {
		return ZoneControl{Available: false, Cells: []ZoneCell{}}
	}
	z14HomePct, z14AwayPct := pctPair(acc.z14H, acc.z14A)
	ftHomePct, _ := pctPair(acc.ftHome, acc.ftAway)
	return ZoneControl{
		Available: true, Zone14HomePct: z14HomePct, Zone14AwayPct: z14AwayPct,
		FieldTiltHomePct: ftHomePct, FinalThirdEntriesHome: acc.ftHome, FinalThirdEntriesAway: acc.ftAway,
		Cells: buildZoneCells(acc.grid),
	}
}

func buildPassNetwork(plays []RawPlayItem, rosters []RawRosterEntry) PassNetwork {
	rosterMeta := map[string]RawRosterEntry{}
	for _, r := range rosters {
		if r.Name != "" {
			rosterMeta[strings.ToLower(r.Name)] = r
		}
	}
	return PassNetwork{
		Home: buildPassSide(plays, "home", rosterMeta),
		Away: buildPassSide(plays, "away", rosterMeta),
	}
}

type passNodeAgg struct {
	id, name string
	sumX     float64
	sumY     float64
	touches  int
	xgChain  float64
}

func buildPassSide(plays []RawPlayItem, side string, roster map[string]RawRosterEntry) PassNetworkSide {
	players, links, analyzed := collectSidePassGraphs(plays, side)
	nodes := rankPassNodes(players, roster)
	linkSlice := rankPassLinks(nodes, links)
	return PassNetworkSide{
		Available: len(nodes) >= 3 && len(linkSlice) >= 1, TotalPassesAnalyzed: analyzed,
		Nodes: nodes, Links: linkSlice,
	}
}

func isPassLinkablePlay(p RawPlayItem) bool {
	if isShotPlay(p) || isGoalPlay(p) {
		return true
	}
	return containsAny(p.TypeText, "pass", "cross", "corner", "free kick", "throw-in")
}

func collectSidePassGraphs(plays []RawPlayItem, side string) (map[string]*passNodeAgg, map[string]int, int) {
	sorted := make([]RawPlayItem, len(plays))
	copy(sorted, plays)
	sort.Slice(sorted, func(i, j int) bool { return sorted[i].Sequence < sorted[j].Sequence })
	players := map[string]*passNodeAgg{}
	links := map[string]int{}
	var prevName string
	var prevSeq, analyzed int
	for _, p := range sorted {
		if p.Side != side || !p.HasCoords || strings.TrimSpace(p.PlayerName) == "" || !isPassLinkablePlay(p) {
			prevName = ""
			continue
		}
		name := strings.TrimSpace(p.PlayerName)
		agg, ok := players[name]
		if !ok {
			agg = &passNodeAgg{id: nonEmptyStr(p.PlayerID, name), name: name}
			players[name] = agg
		}
		agg.sumX += p.X
		agg.sumY += p.Y
		agg.touches++
		if isShotPlay(p) || isGoalPlay(p) {
			agg.xgChain += ComputeSpatialXG(ShotXGInput{X: p.X, Y: p.Y, AttackingRight: side != "away"})
		}
		if containsAny(p.TypeText, "pass") {
			analyzed++
		}
		if prevName != "" && prevName != name && p.Sequence-prevSeq > 0 && p.Sequence-prevSeq <= 3 {
			links[prevName+"->"+name]++
		}
		prevName, prevSeq = name, p.Sequence
	}
	return players, links, analyzed
}

func rankPassNodes(players map[string]*passNodeAgg, roster map[string]RawRosterEntry) []PassNode {
	nodes := make([]PassNode, 0, len(players))
	for _, a := range players {
		meta := roster[strings.ToLower(a.name)]
		nodes = append(nodes, PassNode{
			ID: a.id, Name: a.name, Jersey: meta.Jersey, Role: meta.Position,
			X: round1(a.sumX / float64(a.touches)), Y: round1(a.sumY / float64(a.touches)),
			Touches: a.touches, AvgXGChain: round1(a.xgChain / float64(a.touches)),
		})
	}
	sort.Slice(nodes, func(i, j int) bool { return nodes[i].Touches > nodes[j].Touches })
	if len(nodes) > 11 {
		nodes = nodes[:11]
	}
	return nodes
}

func rankPassLinks(nodes []PassNode, links map[string]int) []PassLink {
	nodeSet := map[string]PassNode{}
	for _, n := range nodes {
		nodeSet[n.Name] = n
	}
	out := make([]PassLink, 0)
	for k, cnt := range links {
		if cnt < 2 {
			continue
		}
		parts := strings.SplitN(k, "->", 2)
		nFrom, ok1 := nodeSet[parts[0]]
		nTo, ok2 := nodeSet[parts[1]]
		if ok1 && ok2 {
			out = append(out, PassLink{FromID: nFrom.ID, ToID: nTo.ID, FromName: nFrom.Name, ToName: nTo.Name, Count: cnt})
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Count > out[j].Count })
	if len(out) > 22 {
		out = out[:22]
	}
	return out
}

func pctPair(a, b int) (float64, float64) {
	if a+b == 0 {
		return 50.0, 50.0
	}
	pa := round1(float64(a) / float64(a+b) * 100.0)
	return pa, round1(100.0 - pa)
}
