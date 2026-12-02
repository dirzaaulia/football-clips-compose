package httpapi

import (
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func (s *Server) handleGetAffiliateOffer(w http.ResponseWriter, r *http.Request) {
	country := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("country")))
	if len(country) != 2 {
		country = "US"
	}
	club := strings.TrimSpace(r.URL.Query().Get("club"))
	comp := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("comp")))
	optOut := r.URL.Query().Get("opt_out") == "true"

	if optOut || strings.EqualFold(r.URL.Query().Get("mode"), "house_pro") {
		s.writeAffiliateOffer(w, buildHouseProOffer(country))
		return
	}
	if s.cfg.AffiliateRepo != nil {
		if offer, err := s.cfg.AffiliateRepo.FindCuratedAffiliateOffer(r.Context(), country, club, comp); err == nil && offer != nil {
			s.writeAffiliateOffer(w, *offer)
			return
		}
	}
	if offer := s.resolveSeaDeeplinkOffer(r, country, club); offer != nil {
		s.writeAffiliateOffer(w, *offer)
		return
	}
	s.writeAffiliateOffer(w, buildAmazonOrHouseOffer(country, club))
}

func (s *Server) writeAffiliateOffer(w http.ResponseWriter, offer domain.AffiliateOffer) {
	w.Header().Set("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
	writeJSON(w, http.StatusOK, offer)
}

func (s *Server) resolveSeaDeeplinkOffer(r *http.Request, country, club string) *domain.AffiliateOffer {
	if s.cfg.AffiliateLinker == nil || club == "" {
		return nil
	}
	storeDomain, ok := map[string]string{
		"ID": "https://shopee.co.id/search?keyword=",
		"MY": "https://shopee.com.my/search?keyword=",
		"SG": "https://shopee.sg/search?keyword=",
		"PH": "https://shopee.ph/search?keyword=",
		"TH": "https://shopee.co.th/search?keyword=",
		"VN": "https://shopee.vn/search?keyword=",
	}[country]
	if !ok {
		return nil
	}
	rawURL := storeDomain + url.QueryEscape(club+" jersey official")
	tracked, err := s.cfg.AffiliateLinker.GenerateDeeplink(r.Context(), country, rawURL)
	if err != nil || tracked == "" {
		return nil
	}
	return &domain.AffiliateOffer{
		Network:        "involve_asia",
		Title:          fmt.Sprintf("%s Official Gear", club),
		Subtitle:       "Shopee / Southeast Asia Official Store",
		CTA:            "Shop Gear",
		DestinationURL: tracked,
		Disclosure:     "Affiliate partner link supporting FootballClips.",
		IsSponsored:    true,
		CountryCode:    country,
	}
}

func buildAmazonOrHouseOffer(country, club string) domain.AffiliateOffer {
	tag := resolveRegionalAmazonTag(country)
	if tag == "" || club == "" {
		return buildHouseProOffer(country)
	}
	domainHost := resolveAmazonDomain(country)
	q := url.QueryEscape(strings.TrimSpace(club) + " official jersey")
	return domain.AffiliateOffer{
		Network:        "amazon",
		Title:          fmt.Sprintf("Official %s Matchday Kit", club),
		Subtitle:       "Supplied via Amazon Associates",
		CTA:            "Shop Gear",
		DestinationURL: fmt.Sprintf("https://%s/s?k=%s&tag=%s", domainHost, q, tag),
		Disclosure:     "As an Amazon Associate, FootballClips earns from qualifying purchases.",
		IsSponsored:    true,
		CountryCode:    country,
	}
}

func buildHouseProOffer(country string) domain.AffiliateOffer {
	return domain.AffiliateOffer{
		Network:        "house_pro",
		Title:          "Go Ad-Free & Unlock Tactical Pro",
		Subtitle:       "Support independent match highlights with zero distractions",
		CTA:            "Upgrade",
		DestinationURL: "https://fc.dirzaaulia.com/settings?upgrade=1",
		Disclosure:     "First-party FootballClips Pro upgrade offer.",
		IsSponsored:    false,
		CountryCode:    country,
	}
}

func resolveRegionalAmazonTag(country string) string {
	if tag := strings.TrimSpace(os.Getenv("AMAZON_TAG_" + country)); tag != "" {
		return tag
	}
	if country == "US" {
		if usTag := strings.TrimSpace(os.Getenv("AMAZON_ASSOCIATE_TAG")); usTag != "" {
			return usTag
		}
		return "drzfc-20"
	}
	if strings.EqualFold(strings.TrimSpace(os.Getenv("AMAZON_ONELINK_ENABLED")), "true") {
		return "drzfc-20"
	}
	return ""
}

func resolveAmazonDomain(country string) string {
	if os.Getenv("AMAZON_TAG_"+country) == "" {
		return "www.amazon.com"
	}
	switch country {
	case "GB":
		return "www.amazon.co.uk"
	case "DE":
		return "www.amazon.de"
	case "FR":
		return "www.amazon.fr"
	case "ES":
		return "www.amazon.es"
	case "IT":
		return "www.amazon.it"
	case "JP":
		return "www.amazon.co.jp"
	case "CA":
		return "www.amazon.ca"
	default:
		return "www.amazon.com"
	}
}
