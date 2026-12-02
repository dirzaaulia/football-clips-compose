package postgres

import (
	"context"
	"errors"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
)

var _ ports.AffiliateRepository = (*Repository)(nil)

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
