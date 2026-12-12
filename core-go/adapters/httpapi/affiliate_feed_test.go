package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type stubAffiliateCacheRepo struct {
	cached map[string]domain.AffiliateOffer
	writes int
}

func (s *stubAffiliateCacheRepo) FindCuratedAffiliateOffer(context.Context, string, string, string) (*domain.AffiliateOffer, error) {
	return nil, nil
}

func (s *stubAffiliateCacheRepo) GetCachedAffiliateOffer(_ context.Context, key string) (*domain.AffiliateOffer, error) {
	if offer, ok := s.cached[key]; ok {
		return &offer, nil
	}
	return nil, nil
}

func (s *stubAffiliateCacheRepo) UpsertCachedAffiliateOffer(_ context.Context, key string, offer domain.AffiliateOffer, _ time.Duration) error {
	if s.cached == nil {
		s.cached = make(map[string]domain.AffiliateOffer)
	}
	s.cached[key] = offer
	s.writes++
	return nil
}

func TestAffiliateFeedAutoPilotAndCache(t *testing.T) {
	repo := &stubAffiliateCacheRepo{}
	srv := NewServer(Config{AffiliateRepo: repo})

	req := httptest.NewRequest(http.MethodGet, "/v1/affiliate/feed?country=US&clubs=Arsenal,Liverpool&comps=PL", nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var resp domain.AffiliateFeedResponse
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode feed: %v", err)
	}
	if resp.CountryCode != "US" || len(resp.Offers) < 3 {
		t.Fatalf("unexpected feed payload: %+v", resp)
	}
	if repo.writes < 2 {
		t.Fatalf("expected auto-pilot offers persisted to 7d cache, got %d writes", repo.writes)
	}
	writesAfterFirst := repo.writes
	rec2 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec2, httptest.NewRequest(http.MethodGet, "/v1/affiliate/feed?country=US&clubs=Arsenal,Liverpool&comps=PL", nil))
	if repo.writes != writesAfterFirst {
		t.Fatalf("expected second request served from cache without new writes (%d vs %d)", repo.writes, writesAfterFirst)
	}
}

func TestAffiliateOfferUnconfiguredSeaFallsBackToHousePro(t *testing.T) {
	srv := NewServer(Config{})
	for _, q := range []string{"country=ID&club=Arsenal", "country=MY&club=Arsenal"} {
		offer := fetchTestAffiliateOffer(t, srv, q)
		if offer.Network != "house_pro" {
			t.Fatalf("%s: expected house_pro fallback, got %+v", q, offer)
		}
	}
}

func TestAffiliateOfferSeaDirectRouting(t *testing.T) {
	srv := NewServer(Config{})
	t.Setenv("SHOPEE_AFFILIATE_ID", "11223344")
	t.Setenv("SHOPEE_AFFILIATE_ID_MY", "99887766")
	t.Setenv("TOKOPEDIA_AFFILIATE_STORE_URL", "https://tokopedia.link/officialjersey")

	idShopee := fetchTestAffiliateOffer(t, srv, "country=ID&club=Arsenal")
	if idShopee.Network != "shopee_id" || !containsSubstring(idShopee.DestinationURL, "s.shopee.co.id/an_redir?") || !containsSubstring(idShopee.DestinationURL, "affiliate_id=11223344") {
		t.Fatalf("unexpected ID shopee offer: %+v", idShopee)
	}
	myShopee := fetchTestAffiliateOffer(t, srv, "country=MY&club=Arsenal")
	if myShopee.Network != "shopee_my" || !containsSubstring(myShopee.DestinationURL, "s.shopee.com.my/an_redir?") || !containsSubstring(myShopee.DestinationURL, "affiliate_id=99887766") {
		t.Fatalf("unexpected MY shopee offer: %+v", myShopee)
	}
	t.Setenv("ID_DEFAULT_STORE", "tokopedia")
	tokped := fetchTestAffiliateOffer(t, srv, "country=ID&club=Arsenal")
	if tokped.Network != "tokopedia" || tokped.DestinationURL != "https://tokopedia.link/officialjersey" {
		t.Fatalf("unexpected ID tokopedia offer: %+v", tokped)
	}
}

func TestAffiliateOfferGlobalAwinImpactAndAmazon(t *testing.T) {
	srv := NewServer(Config{})
	amazonCases := []struct{ query, wantHost string }{
		{"country=GB", "www.amazon.co.uk"},
		{"country=DE&club=Bayern", "www.amazon.de"},
		{"country=JP&club=Arsenal", "www.amazon.co.jp"},
		{"country=AU&club=Arsenal", "www.amazon.com.au"},
		{"country=US", "www.amazon.com"},
	}
	for _, tc := range amazonCases {
		offer := fetchTestAffiliateOffer(t, srv, tc.query)
		if offer.Network != "amazon" || !offer.IsSponsored || !containsSubstring(offer.DestinationURL, tc.wantHost) {
			t.Fatalf("%s: unexpected amazon offer: %+v", tc.query, offer)
		}
	}

	t.Setenv("AWIN_PUBLISHER_ID", "999")
	t.Setenv("AWIN_MERCHANT_ID", "5555")
	awin := fetchTestAffiliateOffer(t, srv, "country=GB&club=Arsenal")
	if awin.Network != "awin" || !containsSubstring(awin.DestinationURL, "awin1.com/cread.php?awinmid=5555&awinaffid=999&ued=") {
		t.Fatalf("unexpected awin offer: %+v", awin)
	}

	t.Setenv("AWIN_PUBLISHER_ID", "")
	t.Setenv("IMPACT_TRACKING_BASE_URL", "https://fanatics.93n6tx.net/c/123/456/789")
	impact := fetchTestAffiliateOffer(t, srv, "country=US&club=Chelsea")
	if impact.Network != "impact" || !containsSubstring(impact.DestinationURL, "https://fanatics.93n6tx.net/c/123/456/789?u=") {
		t.Fatalf("unexpected impact offer: %+v", impact)
	}
}

func fetchTestAffiliateOffer(t *testing.T, srv *Server, query string) domain.AffiliateOffer {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/v1/affiliate/offer?"+query, nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("%s: expected 200, got %d", query, rec.Code)
	}
	var offer domain.AffiliateOffer
	if err := json.NewDecoder(rec.Body).Decode(&offer); err != nil {
		t.Fatalf("%s: decode: %v", query, err)
	}
	return offer
}

func containsSubstring(s, sub string) bool {
	return len(sub) > 0 && len(s) >= len(sub) && (s == sub || indexString(s, sub) >= 0)
}

func indexString(s, sub string) int {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return i
		}
	}
	return -1
}
