package ports

import (
	"context"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// MatchRepository defines the data access contract for match entities.
type MatchRepository interface {
	GetMatchesForSync(ctx context.Context, windowStart, windowEnd time.Time) ([]domain.Match, error)
	UpsertMatches(ctx context.Context, matches []domain.Match) error
	GetPendingHighlights(ctx context.Context, limit int) ([]domain.Match, error)
	UpdateMatchHighlight(ctx context.Context, matchID int64, videoID string, reg *domain.RegionInfo, videoMeta ...domain.VideoMetadata) error
	UpdateMatchCheck(ctx context.Context, matchID int64, reg *domain.RegionInfo) error
	MarkMatchUnavailable(ctx context.Context, matchID int64, reason string, reg *domain.RegionInfo) error
	SaveWaterfallTrace(ctx context.Context, trace domain.MatchWaterfallTrace) error
	GetMatchChannels(ctx context.Context, match domain.Match) ([]string, error)
	GetActiveCompetitionIDs(ctx context.Context) ([]string, error)
}

// TelemetryRepository defines the data access contract for telemetry states.
type TelemetryRepository interface {
	SaveTelemetryState(ctx context.Context, payload domain.CycleTelemetryPayload) error
	RecordEvent(ctx context.Context, event domain.EventRecord) error
}

// FCMLogRepository defines persistence for FCM dispatch logs and delivery aggregates.
type FCMLogRepository interface {
	LogFCMDispatch(ctx context.Context, d domain.FCMDispatch) error
	WasDispatched(ctx context.Context, topic, eventType string, matchID int64, body string) (bool, error)
	UpsertFCMDelivery(ctx context.Context, days []domain.FCMDeliveryDay) error
}

// StandingsRepository defines the data access contract for league standings.
type StandingsRepository interface {
	UpsertStandings(ctx context.Context, entries []domain.StandingEntry) error
	GetTeamFormFromMatches(ctx context.Context, compCode string) (map[string]string, error)
}

// ShortsRepository defines the data access contract for football shorts.
type ShortsRepository interface {
	GetExistingShortVideoIDs(ctx context.Context, limit int) (map[string]bool, error)
	UpsertShorts(ctx context.Context, shorts []domain.FootballShort) error
	GetActiveClubChannels(ctx context.Context, limit int) ([]struct {
		ClubID    int64
		Name      string
		ChannelID string
	}, error)
	GetBroadcasterAndLeagueChannels(ctx context.Context) ([]struct {
		Name      string
		ChannelID string
	}, error)
	MarkChannelsChecked(ctx context.Context, clubIDs []int64) error
	PruneStaleShorts(ctx context.Context, maxAgeDays int, maxCapacity int) (int64, error)
}

// HighlightReportRepository defines persistence for Match Centre highlight reports and resync exclusions.
type HighlightReportRepository interface {
	GetPendingHighlightReports(ctx context.Context, limit int) ([]domain.HighlightReport, error)
	GetHighlightReportByID(ctx context.Context, reportID int64) (*domain.HighlightReport, error)
	MarkHighlightReportNotified(ctx context.Context, reportID int64, discordMessageID string) error
	MarkHighlightReportResolved(ctx context.Context, reportID int64, status string) error
	GetExcludedVideoIDsForMatch(ctx context.Context, matchID int64) ([]string, error)
	GetMatchByID(ctx context.Context, matchID int64) (*domain.Match, error)
}
