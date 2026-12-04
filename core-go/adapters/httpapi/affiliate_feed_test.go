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

func TestAffiliateOfferGlobalAndSeaRouting(t *testing.T) {
	srv := NewServer(Config{})
	cases := []struct {
		query       string
		wantNetwork string
		wantHost    string
	}{
		{"country=ID&club=Arsenal", "tokopedia", "tokopedia.com"},
		{"country=MY&club=Arsenal", "shopee_my", "shopee.com.my"},
		{"country=GB", "amazon", "www.amazon.co.uk"},
		{"country=DE&club=Bayern", "amazon", "www.amazon.de"},
		{"country=JP&club=Arsenal", "amazon", "www.amazon.co.jp"},
		{"country=AU&club=Arsenal", "amazon", "www.amazon.com.au"},
		{"country=US", "amazon", "www.amazon.com"},
	}
	for _, tc := range cases {
		req := httptest.NewRequest(http.MethodGet, "/v1/affiliate/offer?"+tc.query, nil)
		rec := httptest.NewRecorder()
		srv.Handler().ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s: expected 200, got %d", tc.query, rec.Code)
		}
		var offer domain.AffiliateOffer
		if err := json.NewDecoder(rec.Body).Decode(&offer); err != nil {
			t.Fatalf("%s: decode: %v", tc.query, err)
		}
		if offer.Network != tc.wantNetwork || !offer.IsSponsored {
			t.Fatalf("%s: expected network %q sponsored, got %+v", tc.query, tc.wantNetwork, offer)
		}
		if !containsSubstring(offer.DestinationURL, tc.wantHost) {
			t.Fatalf("%s: expected host %q in %q", tc.query, tc.wantHost, offer.DestinationURL)
		}
	}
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
