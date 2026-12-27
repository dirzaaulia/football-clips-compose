package domain

import "time"

// TacticsDataTier classifies how much spatial & statistical telemetry is available for a match.
type TacticsDataTier string

const (
	Tier1Spatial  TacticsDataTier = "TIER_1_SPATIAL"
	Tier2Boxscore TacticsDataTier = "TIER_2_BOXSCORE"
	Tier3Basic    TacticsDataTier = "TIER_3_BASIC"
)

// TacticsTeamMeta identifies home or away team display metadata inside a tactical payload.
type TacticsTeamMeta struct {
	ID             string `json:"id"`
	Name           string `json:"name"`
	ShortName      string `json:"short_name"`
	Crest          string `json:"crest"`
	Color          string `json:"color"`
	AlternateColor string `json:"alternate_color,omitempty"`
	Score          int    `json:"score"`
	ShootoutScore  *int   `json:"shootout_score,omitempty"`
	Formation      string `json:"formation"`
}

// XGSummary captures match-level Expected Goals totals and shot danger breakdown.
type XGSummary struct {
	Home           float64 `json:"home"`
	Away           float64 `json:"away"`
	HomeShots      int     `json:"home_shots"`
	AwayShots      int     `json:"away_shots"`
	HomeOnTarget   int     `json:"home_on_target"`
	AwayOnTarget   int     `json:"away_on_target"`
	HomeBigChances int     `json:"home_big_chances"`
	AwayBigChances int     `json:"away_big_chances"`
	IsEstimated    bool    `json:"is_estimated"`
}

// MomentumBin aggregates attacking pressure in a 5-minute match interval.
type MomentumBin struct {
	Minute       int     `json:"minute"`
	Label        string  `json:"label"`
	HomePressure float64 `json:"home_pressure"`
	AwayPressure float64 `json:"away_pressure"`
	Net          float64 `json:"net"`
}

// ShotEvent represents a spatial shot attempt with modeled Expected Goals.
type ShotEvent struct {
	ID          string   `json:"id"`
	Minute      int      `json:"minute"`
	Clock       string   `json:"clock"`
	Period      int      `json:"period"`
	Side        string   `json:"side"`
	TeamName    string   `json:"team_name"`
	Player      string   `json:"player"`
	Assist      *string  `json:"assist,omitempty"`
	X           float64  `json:"x"`
	Y           float64  `json:"y"`
	TargetX     *float64 `json:"target_x,omitempty"`
	TargetY     *float64 `json:"target_y,omitempty"`
	GoalY       *float64 `json:"goal_y,omitempty"`
	XG          float64  `json:"xg"`
	IsGoal      bool     `json:"is_goal"`
	IsOnTarget  bool     `json:"is_on_target"`
	IsBigChance bool     `json:"is_big_chance"`
	Outcome     string   `json:"outcome"`
	BodyPart    string   `json:"body_part"`
}

// PassNode holds average spatial positioning and involvement for a player.
type PassNode struct {
	ID         string  `json:"id"`
	Name       string  `json:"name"`
	Jersey     string  `json:"jersey"`
	Role       string  `json:"role"`
	X          float64 `json:"x"`
	Y          float64 `json:"y"`
	Touches    int     `json:"touches"`
	AvgXGChain float64 `json:"avg_xg_chain"`
}

// PassLink captures directed passing volume between two teammates.
type PassLink struct {
	FromID   string `json:"from_id"`
	ToID     string `json:"to_id"`
	FromName string `json:"from_name"`
	ToName   string `json:"to_name"`
	Count    int    `json:"count"`
}

// PassNetworkSide captures pass nodes and links for one team.
type PassNetworkSide struct {
	Available           bool       `json:"available"`
	TotalPassesAnalyzed int        `json:"total_passes_analyzed"`
	Nodes               []PassNode `json:"nodes"`
	Links               []PassLink `json:"links"`
}

// PassNetwork holds both home and away passing graphs.
type PassNetwork struct {
	Home PassNetworkSide `json:"home"`
	Away PassNetworkSide `json:"away"`
}

// ZoneCell models pitch control dominance in one of the 18 grid zones (6x3).
type ZoneCell struct {
	Col         int     `json:"col"`
	Row         int     `json:"row"`
	Label       string  `json:"label"`
	HomeShare   float64 `json:"home_share"`
	EventsCount int     `json:"events_count"`
	IsZone14    bool    `json:"is_zone14"`
}

// ZoneControl holds spatial pitch control, Zone 14 tilt, and final-third entries.
type ZoneControl struct {
	Available             bool       `json:"available"`
	Zone14HomePct         float64    `json:"zone14_home_pct"`
	Zone14AwayPct         float64    `json:"zone14_away_pct"`
	FieldTiltHomePct      float64    `json:"field_tilt_home_pct"`
	FinalThirdEntriesHome int        `json:"final_third_entries_home"`
	FinalThirdEntriesAway int        `json:"final_third_entries_away"`
	Cells                 []ZoneCell `json:"cells"`
}

// HeatmapPoint is an intensity-weighted spatial event on the 0..100 pitch.
type HeatmapPoint struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Side   string  `json:"side"`
	Weight float64 `json:"weight"`
	Minute int     `json:"minute"`
}

// TeamStatRow models an aligned boxscore team statistic.
type TeamStatRow struct {
	Key         string   `json:"key"`
	Label       string   `json:"label"`
	HomeValue   string   `json:"home_value"`
	AwayValue   string   `json:"away_value"`
	HomeNumeric *float64 `json:"home_numeric,omitempty"`
	AwayNumeric *float64 `json:"away_numeric,omitempty"`
}

// PlayerRatingItem models per-player metrics (official ESPN stats + labeled estimated rating).
type PlayerRatingItem struct {
	ID             string  `json:"id"`
	Name           string  `json:"name"`
	Jersey         *string `json:"jersey,omitempty"`
	Position       *string `json:"position,omitempty"`
	FormationPlace int     `json:"formation_place,omitempty"`
	Side           string  `json:"side"`
	Starter        bool    `json:"starter"`
	Rating         float64 `json:"rating"`
	IsEstimated    bool    `json:"is_estimated"`
	Goals          int     `json:"goals"`
	Assists        int     `json:"assists"`
	Shots          int     `json:"shots"`
	ShotsOnTarget  int     `json:"shots_on_target,omitempty"`
	Saves          int     `json:"saves,omitempty"`
	XG             float64 `json:"xg"`
	Passes         int     `json:"passes"`
	Tackles        int     `json:"tackles"`
	FoulsCommitted int     `json:"fouls_committed,omitempty"`
	YellowCards    int     `json:"yellow_cards"`
	RedCards       int     `json:"red_cards"`
}

// KeyTacticalEvent represents a key timeline action with optional coordinates and xG.
type KeyTacticalEvent struct {
	ID       string   `json:"id"`
	Minute   int      `json:"minute"`
	Clock    string   `json:"clock"`
	Period   int      `json:"period"`
	Side     string   `json:"side"`
	Type     string   `json:"type"`
	TypeText string   `json:"type_text"`
	Player   string   `json:"player"`
	Assist   *string  `json:"assist,omitempty"`
	Text     string   `json:"text"`
	X        *float64 `json:"x,omitempty"`
	Y        *float64 `json:"y,omitempty"`
	XG       *float64 `json:"xg,omitempty"`
}

// AiTacticalBrief holds a grounded AI or deterministic post-match tactical summary.
type AiTacticalBrief struct {
	Source      string   `json:"source"`
	Headline    string   `json:"headline"`
	Summary     string   `json:"summary"`
	KeyPoints   []string `json:"key_points"`
	GeneratedAt string   `json:"generated_at"`
}

// TacticsSourceCounts records raw upstream sample sizes for telemetry transparency.
type TacticsSourceCounts struct {
	SummaryCommentary int `json:"summary_commentary"`
	CorePlays         int `json:"core_plays"`
	RostersCount      int `json:"rosters_count"`
	StatsCount        int `json:"stats_count"`
}

// MatchTactics is the canonical unified match tactical analytics contract.
type MatchTactics struct {
	MatchID         int64               `json:"match_id"`
	CompetitionCode string              `json:"competition_code"`
	Status          string              `json:"status"`
	HomeTeam        TacticsTeamMeta     `json:"home_team"`
	AwayTeam        TacticsTeamMeta     `json:"away_team"`
	DataTier        TacticsDataTier     `json:"data_tier"`
	XGModelVersion  string              `json:"xg_model_version"`
	XGSummary       XGSummary           `json:"xg_summary"`
	MomentumBins    []MomentumBin       `json:"momentum_bins"`
	ShotMap         []ShotEvent         `json:"shot_map"`
	PassNetwork     PassNetwork         `json:"pass_network"`
	ZoneControl     ZoneControl         `json:"zone_control"`
	HeatmapPoints   []HeatmapPoint      `json:"heatmap_points"`
	TeamStats       []TeamStatRow       `json:"team_stats"`
	PlayerRatings   []PlayerRatingItem  `json:"player_ratings"`
	KeyEvents       []KeyTacticalEvent  `json:"key_events"`
	XGRace          []XGRacePoint       `json:"xg_race,omitempty"`
	Venue           *VenueInfo          `json:"venue,omitempty"`
	Officials       []OfficialInfo      `json:"officials,omitempty"`
	AiTacticalBrief AiTacticalBrief     `json:"ai_tactical_brief"`
	GeneratedAt     time.Time           `json:"generated_at"`
	SourceCounts    TacticsSourceCounts `json:"source_counts"`
}
