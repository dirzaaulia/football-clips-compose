package ports

import (
	"context"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// AffiliateRepository queries curated regional affiliate rows stored in PostgreSQL 16.
type AffiliateRepository interface {
	FindCuratedAffiliateOffer(ctx context.Context, countryCode, clubName, compCode string) (*domain.AffiliateOffer, error)
}

// AffiliateCacheRepository optionally persists auto-generated affiliate links with a 7-day TTL.
type AffiliateCacheRepository interface {
	GetCachedAffiliateOffer(ctx context.Context, cacheKey string) (*domain.AffiliateOffer, error)
	UpsertCachedAffiliateOffer(ctx context.Context, cacheKey string, offer domain.AffiliateOffer, ttl time.Duration) error
}

// AffiliateDeeplinker dynamically wraps raw store URLs into publisher-tracked deeplinks.
type AffiliateDeeplinker interface {
	GenerateDeeplink(ctx context.Context, countryCode, originURL string) (string, error)
}
