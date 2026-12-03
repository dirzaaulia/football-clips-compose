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
