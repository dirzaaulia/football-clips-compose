package domain

// SupportedClub mirrors openspec/specs/contracts/club.schema.json.
type SupportedClub struct {
	ID                  string   `json:"id"`
	TeamID              int      `json:"team_id"`
	Name                string   `json:"name"`
	ShortName           string   `json:"short_name,omitempty"`
	CompetitionCode     string   `json:"competition_code"`
	CompetitionCodes    []string `json:"competition_codes,omitempty"`
	CompetitionName     string   `json:"competition_name,omitempty"`
	CrestURL            string   `json:"crest_url,omitempty"`
	YouTubeHandle       *string  `json:"youtube_handle,omitempty"`
	YouTubeChannelID    *string  `json:"youtube_channel_id,omitempty"`
	ChannelTier         int      `json:"channel_tier,omitempty"`
	BackupChannelHandle *string  `json:"backup_channel_handle,omitempty"`
	Aliases             []string `json:"aliases,omitempty"`
	IsActive            bool     `json:"is_active"`
}

// Competition mirrors openspec/specs/contracts/competition.schema.json.
type Competition struct {
	ID               string  `json:"id"`
	Name             string  `json:"name"`
	ShortName        string  `json:"short_name,omitempty"`
	CountryCode      string  `json:"country_code,omitempty"`
	Slug             string  `json:"slug"`
	Type             string  `json:"type"`
	EmblemURL        string  `json:"emblem_url,omitempty"`
	EmblemDarkURL    string  `json:"emblem_dark_url,omitempty"`
	YouTubeHandle    *string `json:"youtube_handle,omitempty"`
	YouTubeChannelID *string `json:"youtube_channel_id,omitempty"`
	IsActive         bool    `json:"is_active"`
	DisplayOrder     int     `json:"display_order"`
}
