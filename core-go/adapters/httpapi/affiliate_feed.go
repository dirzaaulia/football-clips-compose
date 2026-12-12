package httpapi

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const affiliateCacheTTL = 7 * 24 * time.Hour

func (s *Server) handleGetAffiliateFeed(w http.ResponseWriter, r *http.Request) {
	country := normalizeCountryCode(r.URL.Query().Get("country"))
	if r.URL.Query().Get("opt_out") == "true" {
		s.writeAffiliateFeed(w, domain.AffiliateFeedResponse{
			CountryCode: country,
			Source:      "house_pro",
			Offers:      []domain.AffiliateOffer{buildHouseProOffer(country)},
		})
		return
	}
	clubs := splitCSVTokens(r.URL.Query().Get("clubs"), 4)
	comps := splitCSVTokens(r.URL.Query().Get("comps"), 2)
	offers := s.buildAutoPilotAffiliateFeed(r.Context(), country, clubs, comps)
	s.writeAffiliateFeed(w, domain.AffiliateFeedResponse{
		CountryCode: country,
		Source:      "autopilot_feed",
		Offers:      offers,
	})
}

func (s *Server) writeAffiliateFeed(w http.ResponseWriter, payload domain.AffiliateFeedResponse) {
	w.Header().Set("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
	writeJSON(w, http.StatusOK, payload)
}

func (s *Server) buildAutoPilotAffiliateFeed(
	ctx context.Context,
	country string,
	clubs, comps []string,
) []domain.AffiliateOffer {
	offers := make([]domain.AffiliateOffer, 0, 6)
	seen := make(map[string]struct{}, 6)
	primaryComp := ""
	if len(comps) > 0 {
		primaryComp = strings.ToUpper(comps[0])
	}
	for _, club := range clubs {
		offer := s.resolveSingleAutoPilotOffer(ctx, country, club, primaryComp)
		appendUniqueOffer(&offers, seen, offer)
	}
	for _, comp := range comps {
		compTerm := strings.TrimSpace(comp) + " Matchday"
		offer := s.resolveSingleAutoPilotOffer(ctx, country, compTerm, strings.ToUpper(comp))
		appendUniqueOffer(&offers, seen, offer)
	}
	if len(offers) == 0 {
		appendUniqueOffer(&offers, seen, s.resolveSingleAutoPilotOffer(ctx, country, "Football Club", primaryComp))
	}
	if country == "ID" && !hasOfferNetwork(offers, "shopee") {
		if tracked := buildShopeeDirectLink("ID", "https://shopee.co.id/search?keyword=jersey+bola+original", "matchday_club"); tracked != "" {
			appendUniqueOffer(&offers, seen, *buildShopeeOffer("ID", "Matchday Club", tracked, "shopee_id"))
		}
	}
	appendUniqueOffer(&offers, seen, buildHouseProOffer(country))
	return offers
}

func hasOfferNetwork(offers []domain.AffiliateOffer, prefix string) bool {
	for _, o := range offers {
		if strings.HasPrefix(strings.ToLower(o.Network), prefix) {
			return true
		}
	}
	return false
}

func (s *Server) resolveSingleAutoPilotOffer(ctx context.Context, country, club, comp string) domain.AffiliateOffer {
	if s.cfg.AffiliateRepo != nil {
		if curated, err := s.cfg.AffiliateRepo.FindCuratedAffiliateOffer(ctx, country, club, comp); err == nil && curated != nil {
			return *curated
		}
	}
	cacheRepo, _ := s.cfg.AffiliateRepo.(ports.AffiliateCacheRepository)
	cacheKey := strings.ToLower(country + "|" + strings.TrimSpace(club) + "|" + strings.TrimSpace(comp))
	if cacheRepo != nil {
		if cached, err := cacheRepo.GetCachedAffiliateOffer(ctx, cacheKey); err == nil && cached != nil {
			return *cached
		}
	}
	var resolved domain.AffiliateOffer
	ttl := 24 * time.Hour
	if sea := s.resolveSeaDeeplinkWithContext(ctx, country, club); sea != nil {
		resolved = *sea
	} else if _, isSea := seaShopeeDomains[country]; isSea {
		resolved = buildHouseProOffer(country)
		ttl = 1 * time.Hour
	} else {
		resolved = buildGlobalAffiliateOffer(country, club)
		ttl = 1 * time.Hour
	}
	if cacheRepo != nil && resolved.DestinationURL != "" {
		_ = cacheRepo.UpsertCachedAffiliateOffer(ctx, cacheKey, resolved, ttl)
	}
	return resolved
}

func (s *Server) resolveSeaDeeplinkWithContext(ctx context.Context, country, club string) *domain.AffiliateOffer {
	req := (&http.Request{}).WithContext(ctx)
	return s.resolveSeaDeeplinkOffer(req, country, club)
}

func appendUniqueOffer(out *[]domain.AffiliateOffer, seen map[string]struct{}, offer domain.AffiliateOffer) {
	if offer.DestinationURL == "" || len(*out) >= 6 {
		return
	}
	if _, ok := seen[offer.DestinationURL]; ok {
		return
	}
	seen[offer.DestinationURL] = struct{}{}
	*out = append(*out, offer)
}

func normalizeCountryCode(raw string) string {
	country := strings.ToUpper(strings.TrimSpace(raw))
	if len(country) != 2 {
		return "US"
	}
	return country
}

func splitCSVTokens(raw string, limit int) []string {
	if strings.TrimSpace(raw) == "" || limit <= 0 {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, min(len(parts), limit))
	for _, p := range parts {
		trimmed := strings.TrimSpace(p)
		if trimmed != "" {
			out = append(out, trimmed)
			if len(out) >= limit {
				break
			}
		}
	}
	return out
}
