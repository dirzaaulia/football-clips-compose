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

var seaShopeeDomains = map[string]string{
	"ID": "https://shopee.co.id/search?keyword=",
	"MY": "https://shopee.com.my/search?keyword=",
	"PH": "https://shopee.ph/search?keyword=",
	"TH": "https://shopee.co.th/search?keyword=",
	"VN": "https://shopee.vn/search?keyword=",
}

var amazonCountryDomains = map[string]string{
	"US": "www.amazon.com", "CA": "www.amazon.ca", "MX": "www.amazon.com.mx", "BR": "www.amazon.com.br",
	"GB": "www.amazon.co.uk", "IE": "www.amazon.co.uk",
	"DE": "www.amazon.de", "AT": "www.amazon.de", "CH": "www.amazon.de", "CZ": "www.amazon.de",
	"HU": "www.amazon.de", "SK": "www.amazon.de", "SI": "www.amazon.de", "HR": "www.amazon.de",
	"RO": "www.amazon.de", "BG": "www.amazon.de", "GR": "www.amazon.de", "CY": "www.amazon.de",
	"DK": "www.amazon.de", "FI": "www.amazon.de", "EE": "www.amazon.de", "LV": "www.amazon.de",
	"FR": "www.amazon.fr", "LU": "www.amazon.fr", "MC": "www.amazon.fr",
	"ES": "www.amazon.es", "PT": "www.amazon.es",
	"IT": "www.amazon.it", "NL": "www.amazon.nl", "PL": "www.amazon.pl", "LT": "www.amazon.pl",
	"SE": "www.amazon.se", "NO": "www.amazon.se", "BE": "www.amazon.com.be", "TR": "www.amazon.com.tr",
	"JP": "www.amazon.co.jp", "KR": "www.amazon.co.jp", "TW": "www.amazon.co.jp",
	"IN": "www.amazon.in", "AU": "www.amazon.com.au", "NZ": "www.amazon.com.au",
	"SG": "www.amazon.sg", "AE": "www.amazon.ae", "QA": "www.amazon.ae", "KW": "www.amazon.ae",
	"BH": "www.amazon.ae", "OM": "www.amazon.ae", "JO": "www.amazon.ae", "LB": "www.amazon.ae",
	"SA": "www.amazon.sa", "EG": "www.amazon.eg", "AR": "www.amazon.com.br", "UY": "www.amazon.com.br",
}

func (s *Server) resolveSeaDeeplinkOffer(r *http.Request, country, club string) *domain.AffiliateOffer {
	storeBase, ok := seaShopeeDomains[country]
	if !ok {
		return nil
	}
	label := strings.TrimSpace(club)
	if label == "" {
		label = "Football Club"
	}
	shopeeURL := storeBase + url.QueryEscape(label+" jersey official")
	if country == "ID" {
		tokopediaOffer := buildTokopediaOffer(label)
		if s.cfg.AffiliateLinker != nil {
			if tracked, err := s.cfg.AffiliateLinker.GenerateDeeplink(r.Context(), country, shopeeURL); err == nil && tracked != "" {
				return buildShopeeOffer(country, label, tracked, "involve_asia")
			}
		}
		if strings.EqualFold(strings.TrimSpace(os.Getenv("ID_DEFAULT_STORE")), "shopee") {
			return buildShopeeOffer(country, label, appendAffiliateParam(shopeeURL, "SHOPEE_AFFILIATE_PARAM"), "shopee_id")
		}
		return &tokopediaOffer
	}
	if s.cfg.AffiliateLinker != nil {
		if tracked, err := s.cfg.AffiliateLinker.GenerateDeeplink(r.Context(), country, shopeeURL); err == nil && tracked != "" {
			return buildShopeeOffer(country, label, tracked, "involve_asia")
		}
	}
	return buildShopeeOffer(country, label, appendAffiliateParam(shopeeURL, "SHOPEE_AFFILIATE_PARAM"), "shopee_"+strings.ToLower(country))
}

func buildTokopediaOffer(label string) domain.AffiliateOffer {
	rawURL := "https://www.tokopedia.com/search?st=product&q=" + url.QueryEscape("jersey "+label+" original")
	return domain.AffiliateOffer{
		Network:        "tokopedia",
		Title:          fmt.Sprintf("%s Official Gear", label),
		Subtitle:       "Tokopedia Official Store • Indonesia",
		CTA:            "Shop Tokopedia",
		DestinationURL: appendAffiliateParam(rawURL, "TOKOPEDIA_AFFILIATE_PARAM"),
		Disclosure:     "Affiliate partner link supporting FootballClips.",
		IsSponsored:    true,
		CountryCode:    "ID",
	}
}

func buildShopeeOffer(country, label, destURL, network string) *domain.AffiliateOffer {
	return &domain.AffiliateOffer{
		Network:        network,
		Title:          fmt.Sprintf("%s Official Gear", label),
		Subtitle:       fmt.Sprintf("Shopee %s Official Store", country),
		CTA:            "Shop Shopee",
		DestinationURL: destURL,
		Disclosure:     "Affiliate partner link supporting FootballClips.",
		IsSponsored:    true,
		CountryCode:    country,
	}
}

func appendAffiliateParam(rawURL, envKey string) string {
	extra := strings.TrimLeft(strings.TrimSpace(os.Getenv(envKey)), "?&")
	if extra == "" {
		return rawURL
	}
	if strings.Contains(rawURL, "?") {
		return rawURL + "&" + extra
	}
	return rawURL + "?" + extra
}

func buildAmazonOrHouseOffer(country, club string) domain.AffiliateOffer {
	tag := resolveRegionalAmazonTag(country)
	domainHost := resolveAmazonDomain(country)
	label := strings.TrimSpace(club)
	if label == "" {
		label = "Official Football"
	}
	q := url.QueryEscape(label + " jersey")
	return domain.AffiliateOffer{
		Network:        "amazon",
		Title:          fmt.Sprintf("%s Matchday Kit", label),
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
	if baseTag := strings.TrimSpace(os.Getenv("AMAZON_ASSOCIATE_TAG")); baseTag != "" {
		return baseTag
	}
	return "drzfc-20"
}

func resolveAmazonDomain(country string) string {
	if host, ok := amazonCountryDomains[strings.ToUpper(strings.TrimSpace(country))]; ok {
		return host
	}
	return "www.amazon.com"
}
