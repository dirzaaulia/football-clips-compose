package domain

import (
	"math"
	"strings"
)

const XGModelVersion = "fc-spatial-logit-v2"

// RawTacticsInput carries raw normalized ESPN match events and statistics into domain analytics.
type RawTacticsInput struct {
	MatchID         int64
	CompetitionCode string
	Status          string
	HomeTeam        TacticsTeamMeta
	AwayTeam        TacticsTeamMeta
	TeamStats       []RawTeamStat
	Rosters         []RawRosterEntry
	Plays           []RawPlayItem
	Venue           *VenueInfo
	Officials       []OfficialInfo
	Context         MatchNarrativeContext
	SummaryCount    int
	CorePlaysCount  int
}

// RawTeamStat represents one stat pair from ESPN boxscore.
type RawTeamStat struct {
	Key         string
	Label       string
	HomeDisplay string
	AwayDisplay string
	HomeValue   *float64
	AwayValue   *float64
}

// RawRosterEntry captures a player listed on ESPN team rosters with optional official stats.
type RawRosterEntry struct {
	ID             string
	Name           string
	Jersey         string
	Position       string
	FormationPlace int
	Side           string
	Starter        bool
	Goals          int
	Assists        int
	Shots          int
	ShotsOnTarget  int
	Saves          int
	FoulsCommitted int
	YellowCards    int
	RedCards       int
	HasStats       bool
}

// RawPlayItem is an adapter-agnostic football play event with optional coordinates.
type RawPlayItem struct {
	ID           string
	Sequence     int
	Period       int
	Clock        string
	Minute       int
	Side         string
	TeamID       string
	TypeCode     string
	TypeText     string
	Text         string
	ContactType  string
	PlayerID     string
	PlayerName   string
	AssistID     string
	AssistName   string
	HasCoords    bool
	X            float64
	Y            float64
	HasTarget    bool
	TargetX      float64
	TargetY      float64
	GoalY        *float64
	ScoringPlay  bool
	FromCoreFeed bool
}

// ShotXGInput captures spatial and contextual shot parameters for xG scoring.
type ShotXGInput struct {
	X              float64
	Y              float64
	AttackingRight bool
	BodyPart       string
	IsPenalty      bool
	IsBigChance    bool
	IsFastBreak    bool
	IsCorner       bool
}

// NormalizeEspnCoord converts both 0..1 and 0..100 ESPN floats to a clamped 0..100 pitch coordinate.
func NormalizeEspnCoord(v *float64) (float64, bool) {
	if v == nil || math.IsNaN(*v) || math.IsInf(*v, 0) {
		return 0, false
	}
	raw := *v
	if raw >= 0 && raw <= 1.001 {
		raw *= 100.0
	}
	return clampFloat(raw, 0, 100), true
}

// ComputeSpatialXG returns an estimated Expected Goals probability [0.01..0.96] using FIFA pitch geometry.
func ComputeSpatialXG(in ShotXGInput) float64 {
	if in.IsPenalty {
		return 0.79
	}
	goalX := 100.0
	if !in.AttackingRight {
		goalX = 0.0
	}
	dx := math.Abs(goalX-in.X) * 1.05
	dy := math.Abs(in.Y-50.0) * 0.68
	dist := math.Sqrt(dx*dx + dy*dy)
	if dist < 0.8 {
		dist = 0.8
	}

	const goalWidth = 7.32
	halfG := goalWidth / 2.0
	denom := dx*dx + dy*dy - halfG*halfG
	angle := math.Atan2(goalWidth*dx, math.Max(0.25, denom))
	angle = clampFloat(angle, 0.02, math.Pi)

	logit := -1.55 - 0.128*dist + 1.42*angle
	lowerPart := strings.ToLower(in.BodyPart)
	if strings.Contains(lowerPart, "head") {
		logit -= 0.38
	}
	if in.IsBigChance {
		logit += 0.65
	}
	if in.IsFastBreak {
		logit += 0.25
	}
	if in.IsCorner {
		logit -= 0.15
	}
	prob := 1.0 / (1.0 + math.Exp(-logit))
	prob = clampFloat(prob, 0.01, 0.96)
	return math.Round(prob*1000.0) / 1000.0
}

func clampFloat(v, minV, maxV float64) float64 {
	if v < minV {
		return minV
	}
	if v > maxV {
		return maxV
	}
	return v
}
