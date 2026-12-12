package httpapi

import (
	"fmt"
	"net/url"
	"os"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const (
	brandFullName          = "Football Highlights & Clips"
	brandProName           = "FC Pro"
	affiliateSupportNotice = "Affiliate partner link supporting " + brandFullName + "."
)

var seaShopeeRedirectHosts = map[string]string{
	"ID": "https://s.shopee.co.id/an_redir",
	"MY": "https://s.shopee.com.my/an_redir",
	"PH": "https://s.shopee.ph/an_redir",
	"TH": "https://s.shopee.co.th/an_redir",
	"VN": "https://s.shopee.vn/an_redir",
}

func resolveShopeeAffiliateID(country string) string {
	upper := strings.ToUpper(strings.TrimSpace(country))
	if specific := strings.TrimSpace(os.Getenv("SHOPEE_AFFILIATE_ID_" + upper)); specific != "" {
		return specific
	}
	if upper == "ID" || upper == "" {
		return strings.TrimSpace(os.Getenv("SHOPEE_AFFILIATE_ID"))
	}
	return ""
}

func buildShopeeDirectLink(country, originURL, club string) string {
	upper := strings.ToUpper(strings.TrimSpace(country))
	redirHost, ok := seaShopeeRedirectHosts[upper]
	affID := resolveShopeeAffiliateID(upper)
	if !ok || affID == "" || strings.TrimSpace(originURL) == "" {
		return ""
	}
	subID := "fc_" + slugifyAffiliateToken(club)
	return fmt.Sprintf(
		"%s?origin_link=%s&affiliate_id=%s&sub_id=%s",
		redirHost,
		url.QueryEscape(originURL),
		url.QueryEscape(affID),
		url.QueryEscape(subID),
	)
}

func buildTokopediaDirectOffer(label string) *domain.AffiliateOffer {
	storeURL := strings.TrimSpace(os.Getenv("TOKOPEDIA_AFFILIATE_STORE_URL"))
	if storeURL == "" {
		return nil
	}
	return &domain.AffiliateOffer{
		Network:        "tokopedia",
		Title:          fmt.Sprintf("%s Official Gear", label),
		Subtitle:       "Tokopedia Official Store • Indonesia",
		CTA:            "Shop Tokopedia",
		DestinationURL: storeURL,
		Disclosure:     affiliateSupportNotice,
		IsSponsored:    true,
		CountryCode:    "ID",
	}
}

func buildAwinDirectOffer(country, club string) *domain.AffiliateOffer {
	pubID := strings.TrimSpace(os.Getenv("AWIN_PUBLISHER_ID"))
	mid := strings.TrimSpace(os.Getenv("AWIN_MERCHANT_ID"))
	if pubID == "" || mid == "" {
		return nil
	}
	searchBase := envOrDefault("AWIN_STORE_SEARCH_BASE", "https://www.classicfootballshirts.co.uk/catalogsearch/result/?q=")
	storeName := envOrDefault("AWIN_STORE_NAME", "Classic Football Shirts")
	label := clubOrDefault(club, "Official Football")
	dest := searchBase + url.QueryEscape(label)
	tracked := fmt.Sprintf(
		"https://www.awin1.com/cread.php?awinmid=%s&awinaffid=%s&ued=%s",
		url.QueryEscape(mid),
		url.QueryEscape(pubID),
		url.QueryEscape(dest),
	)
	return &domain.AffiliateOffer{
		Network:        "awin",
		Title:          fmt.Sprintf("%s Matchday Kit", label),
		Subtitle:       fmt.Sprintf("%s • Official Partner", storeName),
		CTA:            "Shop Kit",
		DestinationURL: tracked,
		Disclosure:     affiliateSupportNotice,
		IsSponsored:    true,
		CountryCode:    country,
	}
}

func buildImpactDirectOffer(country, club string) *domain.AffiliateOffer {
	base := strings.TrimSpace(os.Getenv("IMPACT_TRACKING_BASE_URL"))
	if base == "" {
		return nil
	}
	searchBase := envOrDefault("IMPACT_STORE_SEARCH_BASE", "https://www.kitbag.com/en/?query=")
	storeName := envOrDefault("IMPACT_STORE_NAME", "Kitbag Official Store")
	label := clubOrDefault(club, "Official Football")
	dest := searchBase + url.QueryEscape(label)
	sep := "?"
	if strings.Contains(base, "?") {
		sep = "&"
	}
	tracked := base + sep + "u=" + url.QueryEscape(dest)
	return &domain.AffiliateOffer{
		Network:        "impact",
		Title:          fmt.Sprintf("%s Matchday Kit", label),
		Subtitle:       fmt.Sprintf("%s • Official Partner", storeName),
		CTA:            "Shop Kit",
		DestinationURL: tracked,
		Disclosure:     affiliateSupportNotice,
		IsSponsored:    true,
		CountryCode:    country,
	}
}

func buildGlobalAffiliateOffer(country, club string) domain.AffiliateOffer {
	if awin := buildAwinDirectOffer(country, club); awin != nil {
		return *awin
	}
	if impact := buildImpactDirectOffer(country, club); impact != nil {
		return *impact
	}
	return buildAmazonOrHouseOffer(country, club)
}

func slugifyAffiliateToken(raw string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(strings.TrimSpace(raw)) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		} else if r == ' ' || r == '-' || r == '_' {
			if b.Len() > 0 && b.String()[b.Len()-1] != '_' {
				b.WriteByte('_')
			}
		}
		if b.Len() >= 32 {
			break
		}
	}
	out := strings.Trim(b.String(), "_")
	if out == "" {
		return "matchday"
	}
	return out
}

func envOrDefault(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func clubOrDefault(club, fallback string) string {
	trimmed := strings.TrimSpace(club)
	if trimmed == "" {
		return fallback
	}
	return trimmed
}
