package domain

import "time"

// CurrentActiveSeason marks the active season boundary; older seasons are immutable historical archives.
const CurrentActiveSeason = 2026

// HighlightReport represents a user-submitted report enriched with match context.
type HighlightReport struct {
	ID                int64
	MatchID           int64
	HomeTeamName      string
	AwayTeamName      string
	CompetitionName   string
	CompetitionID     string
	Season            int
	MatchUTCDate      *time.Time
	MatchStatus       string
	HomeScore         *int
	AwayScore         *int
	ReportedVideoID   string
	PrimaryVideoID    string
	BackupVideoID     string
	PrimaryRegionInfo *RegionInfo
	BackupRegionInfo  *RegionInfo
	HighlightVideos   []VideoMetadata
	Reason            string
	Note              string
	Status            string
	DiscordMessageID  string
	CreatedAt         time.Time
	ResolvedAt        *time.Time
	Verification      *ReportVerification
}

// ReportVerification captures automated zero-quota checks for false-report triage.
type ReportVerification struct {
	Status        string
	AutoClose     bool
	Playable      bool
	TitleMatched  bool
	YouTubeTitle  string
	YouTubeAuthor string
	ReporterCount int
	Summary       string
}

// IsHistoricalArchive returns true when the report belongs to a pre-active archive season.
func (r HighlightReport) IsHistoricalArchive() bool {
	return r.Season > 0 && r.Season < CurrentActiveSeason
}
