package domain

import (
	"math"
	"strings"
	"time"
)

// BuildMatchTactics synthesizes unified Spatial xG, Pass Networks, Pitch Control, and Ratings.
func BuildMatchTactics(in RawTacticsInput, now time.Time) MatchTactics {
	if now.IsZero() {
		now = time.Now().UTC()
	}
	oriented := orientPlays(in.Plays)
	shots, keyEvents, xgSum := extractShotsAndEvents(oriented, in)
	teamStats := buildTeamStats(in.TeamStats)
	if len(shots) == 0 && len(teamStats) > 0 {
		xgSum = estimateXGFromBoxscore(in.TeamStats)
	}
	heatmap := buildHeatmapPoints(oriented)
	zones := buildZoneControl(oriented)
	passNet := buildPassNetwork(oriented, in.Rosters)
	momentum := buildMomentumBins(oriented, shots)
	ratings := buildPlayerRatings(in.Rosters, shots, oriented)
	tier := resolveDataTier(heatmap, shots, teamStats)

	t := MatchTactics{
		MatchID:         in.MatchID,
		CompetitionCode: in.CompetitionCode,
		Status:          in.Status,
		HomeTeam:        in.HomeTeam,
		AwayTeam:        in.AwayTeam,
		DataTier:        tier,
		XGModelVersion:  XGModelVersion,
		XGSummary:       xgSum,
		MomentumBins:    momentum,
		ShotMap:         shots,
		PassNetwork:     passNet,
		ZoneControl:     zones,
		HeatmapPoints:   heatmap,
		TeamStats:       teamStats,
		PlayerRatings:   ratings,
		KeyEvents:       keyEvents,
		GeneratedAt:     now.UTC(),
		SourceCounts: TacticsSourceCounts{
			SummaryCommentary: in.SummaryCount,
			CorePlays:         in.CorePlaysCount,
			RostersCount:      len(in.Rosters),
			StatsCount:        len(teamStats),
		},
	}
	t.AiTacticalBrief = BuildDeterministicBrief(t)
	return t
}

func orientPlays(plays []RawPlayItem) []RawPlayItem {
	type dirKey struct {
		period int
		side   string
	}
	sumX := map[dirKey]float64{}
	cntX := map[dirKey]int{}
	for _, p := range plays {
		if !p.HasCoords || (!isShotPlay(p) && !p.ScoringPlay) {
			continue
		}
		k := dirKey{period: p.Period, side: p.Side}
		sumX[k] += p.X
		cntX[k]++
	}
	flip := map[dirKey]bool{}
	for k, n := range cntX {
		avg := sumX[k] / float64(n)
		if (k.side == "home" && avg < 50.0) || (k.side == "away" && avg > 50.0) {
			flip[k] = true
		}
	}
	out := make([]RawPlayItem, len(plays))
	for i, p := range plays {
		cp := p
		if cp.HasCoords && flip[dirKey{period: cp.Period, side: cp.Side}] {
			cp.X = round1(100.0 - cp.X)
			cp.Y = round1(100.0 - cp.Y)
			if cp.HasTarget {
				cp.TargetX = round1(100.0 - cp.TargetX)
				cp.TargetY = round1(100.0 - cp.TargetY)
			}
		}
		out[i] = cp
	}
	return out
}

func extractShotsAndEvents(plays []RawPlayItem, in RawTacticsInput) ([]ShotEvent, []KeyTacticalEvent, XGSummary) {
	shots := []ShotEvent{}
	events := []KeyTacticalEvent{}
	var xg XGSummary
	seenIDs := map[string]bool{}
	for _, p := range plays {
		isShot := isShotPlay(p)
		isGoal := p.ScoringPlay || containsAny(p.TypeText, "goal") || containsAny(p.TypeCode, "goal")
		isKey := isGoal || isShot || containsAny(p.TypeText, "card", "sub", "corner", "var", "penalty")
		var shotXGPtr *float64
		if (isShot || isGoal) && p.HasCoords {
			shot := buildShotEvent(p, in, isGoal)
			shots = append(shots, shot)
			xgVal := shot.XG
			shotXGPtr = &xgVal
			accumulateShotXG(&xg, shot)
		}
		if isKey && len(events) < 80 {
			evID := p.ID
			if evID == "" || seenIDs[evID] {
				evID = p.Side + "_" + p.Clock + "_" + p.TypeCode
			}
			if !seenIDs[evID] {
				seenIDs[evID] = true
				events = append(events, toKeyTacticalEvent(p, shotXGPtr))
			}
		}
	}
	xg.Home = math.Round(xg.Home*100.0) / 100.0
	xg.Away = math.Round(xg.Away*100.0) / 100.0
	return shots, events, xg
}

func buildShotEvent(p RawPlayItem, in RawTacticsInput, isGoal bool) ShotEvent {
	txt := strings.ToLower(p.Text + " " + p.TypeText + " " + p.ContactType)
	isPenalty := strings.Contains(txt, "penalty") && !strings.Contains(txt, "conceded")
	isOnTarget := isGoal || strings.Contains(txt, "saved") || strings.Contains(txt, "on target")
	isBigChance := isGoal || isPenalty || (p.X >= 86.0 || p.X <= 14.0) && math.Abs(p.Y-50.0) <= 14.0
	xgVal := ComputeSpatialXG(ShotXGInput{
		X:           p.X,
		Y:           p.Y,
		BodyPart:    p.ContactType,
		IsPenalty:   isPenalty,
		IsBigChance: isBigChance,
		IsFastBreak: strings.Contains(txt, "fast break") || strings.Contains(txt, "counter"),
		IsCorner:    strings.Contains(txt, "corner"),
	})
	teamName := in.HomeTeam.Name
	if p.Side == "away" {
		teamName = in.AwayTeam.Name
	}
	var assistPtr *string
	if strings.TrimSpace(p.AssistName) != "" {
		a := strings.TrimSpace(p.AssistName)
		assistPtr = &a
	}
	tx, ty := p.TargetX, p.TargetY
	if !p.HasTarget {
		tx = 100.0
		if p.Side == "away" {
			tx = 0.0
		}
		ty = 50.0
	}
	return ShotEvent{
		ID:          p.ID,
		Minute:      p.Minute,
		Clock:       p.Clock,
		Period:      p.Period,
		Side:        p.Side,
		TeamName:    teamName,
		Player:      defaultPlayer(p.PlayerName),
		Assist:      assistPtr,
		X:           round1(p.X),
		Y:           round1(p.Y),
		TargetX:     &tx,
		TargetY:     &ty,
		GoalY:       p.GoalY,
		XG:          xgVal,
		IsGoal:      isGoal,
		IsOnTarget:  isOnTarget,
		IsBigChance: isBigChance,
		Outcome:     resolveShotOutcome(isGoal, txt),
		BodyPart:    resolveBodyPart(txt),
	}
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

func buildMomentumBins(plays []RawPlayItem, shots []ShotEvent) []MomentumBin {
	numBins := (momentumMaxMinute(plays) + 4) / 5
	homeRaw := make([]float64, numBins)
	awayRaw := make([]float64, numBins)
	for _, p := range plays {
		idx := clampInt(p.Minute/5, 0, numBins-1)
		w := momentumWeight(p)
		switch p.Side {
		case "away":
			awayRaw[idx] += w
		case "home":
			homeRaw[idx] += w
		}
	}
	for _, sh := range shots {
		idx := clampInt(sh.Minute/5, 0, numBins-1)
		boost := sh.XG * 1.4
		if sh.Side == "away" {
			awayRaw[idx] += boost
		} else {
			homeRaw[idx] += boost
		}
	}
	bins := make([]MomentumBin, 0, numBins)
	for i := 0; i < numBins; i++ {
		hp := clampFloat(homeRaw[i]/4.5, 0, 1.0)
		ap := clampFloat(awayRaw[i]/4.5, 0, 1.0)
		bins = append(bins, MomentumBin{
			Minute:       (i + 1) * 5,
			Label:        formatBinLabel(i),
			HomePressure: math.Round(hp*100.0) / 100.0,
			AwayPressure: math.Round(ap*100.0) / 100.0,
			Net:          math.Round((hp-ap)*100.0) / 100.0,
		})
	}
	return bins
}
