package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type stubTaxRepo struct{ saved []domain.TaxonomyEntry }

func (s *stubTaxRepo) GetTaxonomyEntries(context.Context) ([]domain.TaxonomyEntry, error) {
	return s.saved, nil
}
func (s *stubTaxRepo) UpsertTaxonomyEntry(_ context.Context, entry domain.TaxonomyEntry) error {
	s.saved = append(s.saved, entry)
	return nil
}

func TestAdminEndpointsAuthOverrideAndAllowlist(t *testing.T) {
	repo := &stubGatewayRepo{adminRows: []json.RawMessage{json.RawMessage(`{"id":1}`)}}
	purger := &stubPurger{}
	tax := &stubTaxRepo{}
	srv := NewServer(Config{
		Version:          "3.0.1",
		AdminToken:       "super-secret-admin",
		SessionJWTSecret: "session-hmac-secret",
		RevenueCatSecret: "rc-webhook-secret",
		Repo:             repo,
		TaxonomyRepo:     tax,
		Purger:           purger,
		GoogleVerifier:   stubGoogleVerifier{claims: &GoogleClaims{Sub: "g-1", Email: "fan@example.com"}},
	})
	h := srv.Handler()

	// Unauthorized admin request must fail 401
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/v1/admin/analytics", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 for unauthenticated admin request, got %d", rec.Code)
	}

	// Authorized override clears/sets video + purges cache
	ovReq := httptest.NewRequest(http.MethodPost, "/v1/admin/matches/401841330/override", bytes.NewBufferString(`{"highlight_video_id":"dQw4w9WgXcQ"}`))
	ovReq.Header.Set("Authorization", "Bearer super-secret-admin")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, ovReq)
	if rec.Code != http.StatusOK || repo.overrides[401841330] != "dQw4w9WgXcQ" || purger.count != 1 {
		t.Fatalf("unexpected override response status=%d overrides=%v purge=%d", rec.Code, repo.overrides, purger.count)
	}

	// Admin table read allowlist rejection
	repo.adminRowsErr = errors.New(`unsupported admin table "profiles"`)
	tblReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	tblReq.Header.Set("Authorization", "Bearer super-secret-admin")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, tblReq)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 INVALID_TABLE, got %d", rec.Code)
	}

	// Admin WebSub renew & clear telemetry
	renewReq := httptest.NewRequest(http.MethodPost, "/v1/admin/websub/renew", nil)
	renewReq.Header.Set("Authorization", "Bearer super-secret-admin")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, renewReq)
	if rec.Code != http.StatusAccepted {
		t.Fatalf("expected 202 on websub renew, got %d", rec.Code)
	}

	// Google ID token exchange + entitlement round-trip
	authReq := httptest.NewRequest(http.MethodPost, "/v1/auth/google", bytes.NewBufferString(`{"id_token":"valid"}`))
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, authReq)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 on google auth, got %d: %s", rec.Code, rec.Body.String())
	}
	var authResp struct {
		SessionToken string `json:"session_token"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &authResp)
	if authResp.SessionToken == "" {
		t.Fatal("expected signed session_token")
	}

	// RevenueCat webhook grants premium idempotently
	whReq := httptest.NewRequest(http.MethodPost, "/v1/webhooks/revenuecat", bytes.NewBufferString(`{"event":{"id":"evt-1","type":"INITIAL_PURCHASE","app_user_id":"g-1"}}`))
	whReq.Header.Set("Authorization", "Bearer rc-webhook-secret")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, whReq)
	if rec.Code != http.StatusOK || repo.profile == nil || !repo.profile.IsPremium {
		t.Fatalf("expected webhook to grant premium, status=%d profile=%+v", rec.Code, repo.profile)
	}
}

func TestAdminSessionAllowlistAndGeoEndpoint(t *testing.T) {
	repo := &stubGatewayRepo{adminRows: []json.RawMessage{json.RawMessage(`{"id":1}`)}}
	srv := NewServer(Config{
		Version:            "3.1.0",
		SessionJWTSecret:   "session-hmac-secret",
		AdminAllowedEmails: []string{"owner@example.com"},
		Repo:               repo,
	})
	h := srv.Handler()

	ownerTok, err := signSessionJWT("session-hmac-secret", "u-owner", "OWNER@example.com", 3600e9)
	if err != nil {
		t.Fatal(err)
	}
	fanTok, err := signSessionJWT("session-hmac-secret", "u-fan", "fan@example.com", 3600e9)
	if err != nil {
		t.Fatal(err)
	}

	okReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	okReq.Header.Set("Authorization", "Bearer "+ownerTok)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, okReq)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected allowlisted owner session JWT to succeed, got %d", rec.Code)
	}

	denyReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	denyReq.Header.Set("Authorization", "Bearer "+fanTok)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, denyReq)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected non-allowlisted user session JWT to fail 401, got %d", rec.Code)
	}

	geoReq := httptest.NewRequest(http.MethodGet, "/v1/geo", nil)
	geoReq.Header.Set("CF-IPCountry", "ID")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, geoReq)
	if rec.Code != http.StatusOK || !bytes.Contains(rec.Body.Bytes(), []byte(`"ID"`)) {
		t.Fatalf("expected /v1/geo to return ID, got %d: %s", rec.Code, rec.Body.String())
	}

	tsBareReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	tsBareReq.RemoteAddr = "100.64.10.5:54321"
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, tsBareReq)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected bare Tailscale CGNAT peer without login header to fail 401, got %d", rec.Code)
	}

	tsDenyReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	tsDenyReq.RemoteAddr = "100.64.10.5:54321"
	tsDenyReq.Header.Set("Tailscale-User-Login", "stranger@example.com")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, tsDenyReq)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected non-allowlisted Tailscale login to fail 401, got %d", rec.Code)
	}

	tsReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	tsReq.RemoteAddr = "100.64.10.5:54321"
	tsReq.Header.Set("Tailscale-User-Login", "owner@example.com")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, tsReq)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected allowlisted Tailscale peer to pass admin auth, got %d", rec.Code)
	}

	cfSpoofReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	cfSpoofReq.RemoteAddr = "100.64.10.5:54321"
	cfSpoofReq.Header.Set("CF-Connecting-IP", "8.8.8.8")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, cfSpoofReq)
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected CF-Connecting-IP request to fail admin auth, got %d", rec.Code)
	}

	preReq := httptest.NewRequest(http.MethodOptions, "/v1/admin/table/profiles", nil)
	preReq.RemoteAddr = "127.0.0.1:41234"
	preReq.Header.Set("Tailscale-User-Login", "dirzaaulia11@gmail.com")
	preReq.Header.Set("Origin", "https://footballclips-telemetry.web.app")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, preReq)
	if rec.Code != http.StatusNoContent || rec.Header().Get("Access-Control-Allow-Origin") != "https://footballclips-telemetry.web.app" {
		t.Fatalf("expected 204 with Tailscale CORS header, got %d (%s)", rec.Code, rec.Header().Get("Access-Control-Allow-Origin"))
	}

	tsLoopReq := httptest.NewRequest(http.MethodGet, "/v1/admin/table/profiles", nil)
	tsLoopReq.RemoteAddr = "127.0.0.1:41234"
	tsLoopReq.Header.Set("Tailscale-User-Login", "owner@example.com")
	tsLoopReq.Header.Set("Origin", "https://footballclips-telemetry.web.app")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, tsLoopReq)
	if rec.Code != http.StatusOK || rec.Header().Get("Access-Control-Allow-Origin") != "https://footballclips-telemetry.web.app" {
		t.Fatalf("expected 200 with Tailscale CORS header, got %d", rec.Code)
	}
}
