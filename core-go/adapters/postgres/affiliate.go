package postgres

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
)

var (
	_ ports.AffiliateRepository      = (*Repository)(nil)
	_ ports.AffiliateCacheRepository = (*Repository)(nil)
)

// FindCuratedAffiliateOffer loads the best active curated merchandise/affiliate entry for country and club.
func (r *Repository) FindCuratedAffiliateOffer(
	ctx context.Context,
	countryCode, clubName, compCode string,
) (*domain.AffiliateOffer, error) {
	if r == nil || r.pool == nil {
		return nil, nil
	}
	cc := strings.ToUpper(strings.TrimSpace(countryCode))
	if cc == "" {
		cc = "US"
	}
	club := strings.TrimSpace(clubName)
	comp := strings.ToUpper(strings.TrimSpace(compCode))

	row := r.pool.QueryRow(ctx, `
		SELECT COALESCE(NULLIF(network, ''), 'amazon'), product_title, category,
		       affiliate_url, COALESCE(image_url, ''), marketplace
		FROM public.affiliate_merchandise
		WHERE is_active = TRUE
		  AND (UPPER(country_code) = $1 OR UPPER(marketplace) = $1 OR UPPER(country_code) = 'GLOBAL')
		  AND ($2 = '' OR LOWER(club_name) = LOWER($2) OR LOWER(club_name) LIKE '%' || LOWER($2) || '%')
		  AND ($3 = '' OR UPPER(COALESCE(competition_code, '')) = $3 OR COALESCE(competition_code, '') = '')
		ORDER BY
			CASE WHEN LOWER(club_name) = LOWER($2) THEN 0 ELSE 1 END,
			CASE WHEN UPPER(country_code) = $1 OR UPPER(marketplace) = $1 THEN 0 ELSE 1 END,
			updated_at DESC
		LIMIT 1`,
		cc, club, comp,
	)
	var network, title, category, destURL, imgURL, market string
	err := row.Scan(&network, &title, &category, &destURL, &imgURL, &market)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &domain.AffiliateOffer{
		Network:        strings.ToLower(network),
		Title:          title,
		Subtitle:       category,
		CTA:            "View Offer",
		DestinationURL: destURL,
		ImageURL:       imgURL,
		Disclosure:     "Affiliate partner link supporting FootballClips.",
		IsSponsored:    true,
		CountryCode:    cc,
	}, nil
}

// GetCachedAffiliateOffer retrieves a fresh (< expires_at) auto-generated affiliate offer from PostgreSQL.
func (r *Repository) GetCachedAffiliateOffer(ctx context.Context, cacheKey string) (*domain.AffiliateOffer, error) {
	if r == nil || r.pool == nil || strings.TrimSpace(cacheKey) == "" {
		return nil, nil
	}
	row := r.pool.QueryRow(ctx, `
		SELECT network, country_code, title, subtitle, cta, destination_url, image_url, disclosure, is_sponsored
		FROM public.affiliate_link_cache
		WHERE cache_key = $1 AND expires_at > NOW()`,
		cacheKey,
	)
	var offer domain.AffiliateOffer
	err := row.Scan(
		&offer.Network, &offer.CountryCode, &offer.Title, &offer.Subtitle,
		&offer.CTA, &offer.DestinationURL, &offer.ImageURL, &offer.Disclosure, &offer.IsSponsored,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &offer, nil
}

// UpsertCachedAffiliateOffer stores an auto-generated affiliate offer in PostgreSQL with a sliding TTL.
func (r *Repository) UpsertCachedAffiliateOffer(
	ctx context.Context,
	cacheKey string,
	offer domain.AffiliateOffer,
	ttl time.Duration,
) error {
	if r == nil || r.pool == nil || strings.TrimSpace(cacheKey) == "" || ttl <= 0 {
		return nil
	}
	expiresAt := time.Now().UTC().Add(ttl)
	_, err := r.pool.Exec(ctx, `
		INSERT INTO public.affiliate_link_cache (
			cache_key, network, country_code, title, subtitle, cta, destination_url, image_url, disclosure, is_sponsored, expires_at, updated_at
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
		ON CONFLICT (cache_key) DO UPDATE SET
			network = EXCLUDED.network,
			country_code = EXCLUDED.country_code,
			title = EXCLUDED.title,
			subtitle = EXCLUDED.subtitle,
			cta = EXCLUDED.cta,
			destination_url = EXCLUDED.destination_url,
			image_url = EXCLUDED.image_url,
			disclosure = EXCLUDED.disclosure,
			is_sponsored = EXCLUDED.is_sponsored,
			expires_at = EXCLUDED.expires_at,
			updated_at = NOW()`,
		cacheKey, offer.Network, offer.CountryCode, offer.Title, offer.Subtitle,
		offer.CTA, offer.DestinationURL, offer.ImageURL, offer.Disclosure, offer.IsSponsored, expiresAt,
	)
	return err
}
