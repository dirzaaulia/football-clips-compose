package domain

// VenueInfo captures match stadium details (ESPN gameInfo + optional Wikidata CC0 enrichment).
type VenueInfo struct {
	Name       string `json:"name,omitempty"`
	City       string `json:"city,omitempty"`
	Country    string `json:"country,omitempty"`
	Capacity   int    `json:"capacity,omitempty"`
	YearBuilt  int    `json:"year_built,omitempty"`
	Attendance int    `json:"attendance,omitempty"`
	Source     string `json:"source,omitempty"`
}

// OfficialInfo captures a match official (referee, assistant, fourth official).
type OfficialInfo struct {
	Name string `json:"name"`
	Role string `json:"role,omitempty"`
}

// XGRacePoint stores cumulative estimated xG progression at a match minute.
type XGRacePoint struct {
	Minute int     `json:"minute"`
	HomeXG float64 `json:"home_xg"`
	AwayXG float64 `json:"away_xg"`
}
