package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type stubAPIKeyRepo struct {
	byHash   map[string]*domain.APIKeyRecord
	byID     map[string]*domain.APIKeyRecord
	abuses   []domain.APIAbuseEvent
	usageLog []domain.APIUsageEvent
}

func (s *stubAPIKeyRepo) LookupAPIKeyByHash(_ context.Context, h string) (*domain.APIKeyRecord, error) {
	return s.byHash[h], nil
}
func (s *stubAPIKeyRepo) CreateAPIKey(_ context.Context, r domain.APIKeyRecord) (*domain.APIKeyRecord, error) {
	r.ID = "00000000-0000-0000-0000-000000000001"
	r.Status = "ACTIVE"
	s.byHash[r.KeyHash] = &r
	s.byID[r.ID] = &r
	return &r, nil
}
func (s *stubAPIKeyRepo) ListAPIKeys(_ context.Context, _ int) ([]domain.APIKeyRecord, error) {
	var out []domain.APIKeyRecord
	for _, v := range s.byID {
		out = append(out, *v)
	}
	return out, nil
}
func (s *stubAPIKeyRepo) UpdateAPIKeyStatus(_ context.Context, id, status, reason string) error {
	if r, ok := s.byID[id]; ok {
		r.Status = status
		r.SuspendReason = reason
	}
	return nil
}
func (s *stubAPIKeyRepo) DeleteAPIKey(_ context.Context, id string) error {
	delete(s.byID, id)
	return nil
}
func (s *stubAPIKeyRepo) FlushAPIUsage(_ context.Context, evs []domain.APIUsageEvent) error {
	s.usageLog = append(s.usageLog, evs...)
	return nil
}
func (s *stubAPIKeyRepo) RecordAPIAbuse(_ context.Context, ev domain.APIAbuseEvent) error {
	s.abuses = append(s.abuses, ev)
	return nil
}
func (s *stubAPIKeyRepo) ListAPIAbuseEvents(_ context.Context, _ int) ([]domain.APIAbuseEvent, error) {
	return s.abuses, nil
}
func (s *stubAPIKeyRepo) GetAPIKeyDailyUsage(_ context.Context, _ string, _ int) ([]map[string]any, error) {
	return []map[string]any{{"date": "2026-12-04", "requests": 5}}, nil
}

type stubCommercialRepo struct{}

func (s *stubCommercialRepo) ListCompetitionsPublic(_ context.Context) ([]map[string]any, error) {
	return []map[string]any{{"id": "PL", "name": "Premier League"}}, nil
}
func (s *stubCommercialRepo) ListMatchesPublic(_ context.Context, q ports.CommercialMatchesQuery) ([]map[string]any, int, error) {
	return []map[string]any{{"id": 123, "competition_id": "PL", "per_page": q.PerPage}}, 1, nil
}
func (s *stubCommercialRepo) GetMatchByIDPublic(_ context.Context, id int64) (map[string]any, error) {
	return map[string]any{"id": id}, nil
}
func (s *stubCommercialRepo) ListStandingsPublic(_ context.Context, _ string, _ int) ([]map[string]any, error) {
	return []map[string]any{{"position": 1, "team_name": "Arsenal"}}, nil
}
func (s *stubCommercialRepo) ListClubsPublic(_ context.Context, _, _ string, _, _ int) ([]map[string]any, int, error) {
	return []map[string]any{{"name": "Arsenal"}}, 1, nil
}
func (s *stubCommercialRepo) ListHighlightsPublic(_ context.Context, _ string, _ bool, _, _ int) ([]map[string]any, int, error) {
	return []map[string]any{{"id": 123}}, 1, nil
}
func (s *stubCommercialRepo) ListShortsPublic(_ context.Context, _ string, _, _ int) ([]map[string]any, int, error) {
	return []map[string]any{{"video_id": "abc"}}, 1, nil
}

func TestCommercialAPIKeyAuthRateLimitAndETag(t *testing.T) {
	rawKey := "fc_live_testkey1234567890"
	repo := &stubAPIKeyRepo{
		byHash: map[string]*domain.APIKeyRecord{
			hashAPIKey(rawKey): {
				ID: "key-1", KeyHash: hashAPIKey(rawKey), KeyPrefix: "fc_live_testke",
				OwnerName: "Acme", PlanTier: "FREE", RPMLimit: 2, DailyQuota: 100, Status: "ACTIVE",
			},
		},
		byID: map[string]*domain.APIKeyRecord{},
	}
	repo.byID["key-1"] = repo.byHash[hashAPIKey(rawKey)]
	srv := NewServer(Config{
		APIKeyRepo: repo, CommercialRepo: &stubCommercialRepo{}, FirstPartyClientKey: "internal-app-secret",
	})
	h := srv.Handler()

	req1 := httptest.NewRequest(http.MethodGet, "/v1/matches", nil)
	rec1 := httptest.NewRecorder()
	h.ServeHTTP(rec1, req1)
	if rec1.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 without key, got %d", rec1.Code)
	}

	req2 := httptest.NewRequest(http.MethodGet, "/v1/matches?per_page=999", nil)
	req2.Header.Set("X-API-Key", rawKey)
	rec2 := httptest.NewRecorder()
	h.ServeHTTP(rec2, req2)
	if rec2.Code != http.StatusOK {
		t.Fatalf("expected 200 with valid key, got %d", rec2.Code)
	}
	if rec2.Header().Get("X-RateLimit-Limit") != "2" || rec2.Header().Get("ETag") == "" {
		t.Fatalf("missing rate limit or ETag headers: %+v", rec2.Header())
	}
	var body map[string]any
	_ = json.Unmarshal(rec2.Body.Bytes(), &body)
	meta := body["meta"].(map[string]any)
	if int(meta["per_page"].(float64)) != 50 {
		t.Fatalf("expected clamped per_page=50, got %v", meta["per_page"])
	}

	req3 := httptest.NewRequest(http.MethodGet, "/v1/matches?per_page=999", nil)
	req3.Header.Set("X-API-Key", rawKey)
	req3.Header.Set("If-None-Match", rec2.Header().Get("ETag"))
	rec3 := httptest.NewRecorder()
	h.ServeHTTP(rec3, req3)
	if rec3.Code != http.StatusNotModified {
		t.Fatalf("expected 304 Not Modified on ETag match, got %d", rec3.Code)
	}

	req4 := httptest.NewRequest(http.MethodGet, "/v1/competitions", nil)
	req4.Header.Set("X-API-Key", rawKey)
	rec4 := httptest.NewRecorder()
	h.ServeHTTP(rec4, req4)
	if rec4.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 on 3rd request (RPMLimit=2), got %d", rec4.Code)
	}

	reqApp := httptest.NewRequest(http.MethodGet, "/v1/competitions", nil)
	reqApp.Header.Set("X-App-Client", "internal-app-secret")
	recApp := httptest.NewRecorder()
	h.ServeHTTP(recApp, reqApp)
	if recApp.Code != http.StatusOK {
		t.Fatalf("expected 200 for first-party X-App-Client, got %d", recApp.Code)
	}
}

func TestAbuseDetectorAutoSuspendsMultiIP(t *testing.T) {
	repo := &stubAPIKeyRepo{
		byHash: map[string]*domain.APIKeyRecord{},
		byID: map[string]*domain.APIKeyRecord{
			"key-abuse": {ID: "key-abuse", Status: "ACTIVE"},
		},
	}
	det := &abuseDetector{repo: repo, windows: make(map[string]*abuseWindow)}
	now := time.Now().UTC()
	for i := 1; i <= 6; i++ {
		ip := "10.0." + string(rune('0'+i)) + ".5"
		det.evaluateEvent(domain.APIUsageEvent{
			KeyID: "key-abuse", ClientIP: ip, IPPrefix: "10.0." + string(rune('0'+i)) + ".0",
			Method: "GET", Path: "/v1/matches", StatusCode: 200, CreatedAt: now,
		})
	}
	if repo.byID["key-abuse"].Status != "SUSPENDED" || len(repo.abuses) != 1 {
		t.Fatalf("expected auto-suspend and 1 abuse event, got status=%s abuses=%d", repo.byID["key-abuse"].Status, len(repo.abuses))
	}
}
