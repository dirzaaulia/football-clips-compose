package domain

// AffiliateOffer represents a localized, Policy-compliant merchandise, broadcaster, or house promo card.
type AffiliateOffer struct {
	Network        string `json:"network"`
	Title          string `json:"title"`
	Subtitle       string `json:"subtitle"`
	CTA            string `json:"cta"`
	DestinationURL string `json:"destination_url"`
	ImageURL       string `json:"image_url,omitempty"`
	Disclosure     string `json:"disclosure"`
	IsSponsored    bool   `json:"is_sponsored"`
	CountryCode    string `json:"country_code"`
}

// AffiliateFeedResponse is returned by GET /v1/affiliate/feed for auto-pilot batch monetization.
type AffiliateFeedResponse struct {
	CountryCode string           `json:"country_code"`
	Source      string           `json:"source"`
	Offers      []AffiliateOffer `json:"offers"`
}
