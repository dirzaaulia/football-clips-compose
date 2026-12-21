package ports

import (
	"context"
	"encoding/json"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// PoolMetrics captures database connection pool saturation metrics for /readyz and /metrics.
type PoolMetrics struct {
	TotalConns   int32 `json:"total_conns"`
	IdleConns    int32 `json:"idle_conns"`
	AcquiredConn int32 `json:"acquired_conns"`
	MaxConns     int32 `json:"max_conns"`
}

// GatewayRepository defines typed PostgreSQL operations for the Go API Gateway.
type GatewayRepository interface {
	Ping(ctx context.Context) error
	PoolStats() PoolMetrics
	ClaimWebhookEvent(ctx context.Context, eventID, eventType, appUserID string) (alreadyProcessed bool, err error)
	UpsertProfilePremium(ctx context.Context, userID string, isPremium bool) error
	ProcessRevenueCatEventTx(
		ctx context.Context,
		eventID, eventType, appUserID string,
		eventTSMs int64,
		isPremium, shouldUpdate bool,
	) (alreadyProcessed bool, err error)
	UpsertGoogleProfile(ctx context.Context, profile domain.ProfileRecord) (*domain.ProfileRecord, error)
	GetProfileByID(ctx context.Context, userID string) (*domain.ProfileRecord, error)
	InsertHighlightReport(ctx context.Context, report domain.HighlightReportInput) (int64, error)
	UpsertClubFollow(ctx context.Context, follow domain.ClubFollowInput) error
	DeleteClubFollow(ctx context.Context, deviceID string, clubID int) error
	InsertAnalyticsEvent(ctx context.Context, ev domain.AnalyticsEventInput) error
	UpsertAppSession(ctx context.Context, deviceID, platform string, payload []byte) error
	InsertAppCrash(ctx context.Context, crash domain.AppCrashInput) error
	OverrideMatchHighlight(ctx context.Context, matchID int64, videoID string) error
	ListRecentAnalytics(ctx context.Context, limit int) ([]domain.AnalyticsRow, error)
	ListAdminTableRows(ctx context.Context, table string, limit int) ([]json.RawMessage, error)
	GetAdminTelemetrySnapshot(ctx context.Context) (json.RawMessage, error)
	GetMatchPlayback(ctx context.Context, matchID int64, country string) (json.RawMessage, error)
	InsertContactInquiry(ctx context.Context, in domain.ContactInquiryInput) (int64, error)
	ClearTelemetryEvents(ctx context.Context) error
}
