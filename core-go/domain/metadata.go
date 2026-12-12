package domain

// VideoMetadata models typed highlight metadata stored inside matches.highlight_videos JSONB.
type VideoMetadata struct {
	VideoID           string      `json:"video_id"`
	Title             string      `json:"title"`
	Channel           string      `json:"channel"`
	ChannelHandle     string      `json:"channel_handle"`
	Source            string      `json:"source"`
	Role              string      `json:"role"`
	IsWorldwide       bool        `json:"is_worldwide"`
	YouTubeRegionInfo *RegionInfo `json:"youtube_region_info,omitempty"`
}

// MatchSummary models typed match detail stats retrieved from ESPN summary endpoints.
type MatchSummary struct {
	EventID         int64  `json:"event_id"`
	CompetitionCode string `json:"competition_code"`
	Status          string `json:"status"`
	DisplayClock    string `json:"display_clock,omitempty"`
	HomeScore       *int   `json:"home_score,omitempty"`
	AwayScore       *int   `json:"away_score,omitempty"`
	HomePenalties   *int   `json:"home_penalties,omitempty"`
	AwayPenalties   *int   `json:"away_penalties,omitempty"`
}

// TelemetryEventMeta models typed diagnostic metadata persisted with worker_events.
type TelemetryEventMeta struct {
	MatchID  *int64 `json:"match_id,omitempty"`
	Pipeline string `json:"pipeline"`
	Service  string `json:"service"`
}
