package domain

import "time"

// HighlightReport represents a user-submitted report for a wrong or broken highlight video.
type HighlightReport struct {
	ID               int64
	MatchID          int64
	HomeTeamName     string
	AwayTeamName     string
	CompetitionName  string
	ReportedVideoID  string
	Reason           string
	Note             string
	Status           string
	DiscordMessageID string
	CreatedAt        time.Time
	ResolvedAt       *time.Time
}
