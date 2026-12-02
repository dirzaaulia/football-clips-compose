package ports

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// AffiliateRepository queries curated regional affiliate rows stored in PostgreSQL 16.
type AffiliateRepository interface {
	FindCuratedAffiliateOffer(ctx context.Context, countryCode, clubName, compCode string) (*domain.AffiliateOffer, error)
}

// AffiliateDeeplinker dynamically wraps raw store URLs into publisher-tracked deeplinks.
type AffiliateDeeplinker interface {
	GenerateDeeplink(ctx context.Context, countryCode, originURL string) (string, error)
}
