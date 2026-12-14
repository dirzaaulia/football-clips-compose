package ports

import (
	"context"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// APIKeyRepository manages commercial API keys, usage metering, and abuse logs.
type APIKeyRepository interface {
	LookupAPIKeyByHash(ctx context.Context, keyHash string) (*domain.APIKeyRecord, error)
	CreateAPIKey(ctx context.Context, rec domain.APIKeyRecord) (*domain.APIKeyRecord, error)
	ListAPIKeys(ctx context.Context, limit int) ([]domain.APIKeyRecord, error)
	UpdateAPIKeyStatus(ctx context.Context, keyID, status, reason string) error
	DeleteAPIKey(ctx context.Context, keyID string) error
	FlushAPIUsage(ctx context.Context, events []domain.APIUsageEvent) error
	RecordAPIAbuse(ctx context.Context, ev domain.APIAbuseEvent) error
	ListAPIAbuseEvents(ctx context.Context, limit int) ([]domain.APIAbuseEvent, error)
	GetAPIKeyDailyUsage(ctx context.Context, keyID string, days int) ([]map[string]any, error)
}

// CommercialMatchesQuery filters paginated commercial /v1/matches queries.
type CommercialMatchesQuery struct {
	Competition    string
	Status         string
	DateFrom       *time.Time
	DateTo         *time.Time
	TeamID         int64
	HasHighlight   *bool
	EmbeddableOnly bool
	Page           int
	PerPage        int
}

// CommercialDataRepository serves general-purpose read endpoints for /v1/*.
type CommercialDataRepository interface {
	ListCompetitionsPublic(ctx context.Context) ([]map[string]any, error)
	ListMatchesPublic(ctx context.Context, q CommercialMatchesQuery) ([]map[string]any, int, error)
	GetMatchByIDPublic(ctx context.Context, matchID int64) (map[string]any, error)
	ListStandingsPublic(ctx context.Context, competition string, season int) ([]map[string]any, error)
	ListClubsPublic(ctx context.Context, competition, search string, page, perPage int) ([]map[string]any, int, error)
	ListHighlightsPublic(ctx context.Context, competition string, embedOnly bool, page, perPage int) ([]map[string]any, int, error)
	ListShortsPublic(ctx context.Context, competition string, page, perPage int) ([]map[string]any, int, error)
}
