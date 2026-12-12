package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/internal/enggate"
)

type stubDeeplinker struct{}

func (stubDeeplinker) GenerateDeeplink(_ context.Context, _, origin string) (string, error) {
	return "https://invl.io/cl-tracked?url=" + origin, nil
}

func TestSecurityRateLimitRetryAfterAndProxyTrust(t *testing.T) {
	srv := NewServer(Config{Version: "3.1.0", RateLimitPerMin: 2})
	h := srv.Handler()

	// Spoofed public remote addr must NOT trust X-Real-IP
	r1 := httptest.NewRequest(http.MethodGet, "/v1/affiliate/offer?country=US&club=Arsenal", nil)
	r1.RemoteAddr = "203.0.113.9:1111"
	r1.Header.Set("X-Real-IP", "1.1.1.1")
	rec1 := httptest.NewRecorder()
	h.ServeHTTP(rec1, r1)
	if rec1.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec1.Code)
	}
	// Validate live affiliate response against OpenSpec JSON Schema!
	var offerDoc any
	_ = json.Unmarshal(rec1.Body.Bytes(), &offerDoc)
	var schema map[string]any
	_ = json.Unmarshal([]byte(`{"type":"object","required":["network","title","destination_url","disclosure","is_sponsored","country_code"],"properties":{"network":{"type":"string"},"title":{"type":"string"},"destination_url":{"type":"string","format":"uri"},"disclosure":{"type":"string"},"is_sponsored":{"type":"boolean"},"country_code":{"type":"string"}}}`), &schema)
	if errs := enggate.ValidateJSONAgainstSchema(offerDoc, schema); len(errs) > 0 {
		t.Fatalf("affiliate offer schema errors: %v", errs)
	}

	r2 := httptest.NewRequest(http.MethodGet, "/v1/affiliate/offer?country=US&club=Arsenal", nil)
	r2.RemoteAddr = "203.0.113.9:2222"
	r2.Header.Set("X-Real-IP", "8.8.8.8")
	h.ServeHTTP(httptest.NewRecorder(), r2)

	r3 := httptest.NewRequest(http.MethodGet, "/v1/affiliate/offer?country=US&club=Arsenal", nil)
	r3.RemoteAddr = "203.0.113.9:3333"
	r3.Header.Set("X-Real-IP", "9.9.9.9")
	rec3 := httptest.NewRecorder()
	h.ServeHTTP(rec3, r3)
	if rec3.Code != http.StatusTooManyRequests || rec3.Header().Get("Retry-After") == "" {
		t.Fatalf("expected 429 + Retry-After against spoofed public X-Real-IP, got code=%d retry=%q", rec3.Code, rec3.Header().Get("Retry-After"))
	}
}

func TestGoogleAuthSessionJWTRCWebhookAndAffiliateRouter(t *testing.T) {
	repo := &stubGatewayRepo{}
	srv := NewServer(Config{
		Version:          "3.1.0",
		Repo:             repo,
		RevenueCatSecret: "rc_secret_123",
		SessionJWTSecret: "super_secret_signing_key_32_bytes_minimum",
		GoogleVerifier: stubGoogleVerifier{claims: &GoogleClaims{
			Sub: "sub_99", Email: "pro@example.com", EmailVerified: true, Name: "Fan",
			Iss: "https://accounts.google.com", Exp: time.Now().Add(time.Hour).Unix(),
		}},
		AffiliateLinker: stubDeeplinker{},
		RateLimitPerMin: 120,
		MetricsSnapshot: func() CycleHealthSnapshot {
			now := time.Now().UTC().Unix()
			return CycleHealthSnapshot{LastSyncUnix: now, NextSyncDeadlineUnix: now + 3600}
		},
	})
	h := srv.Handler()

	// Google Auth -> Session JWT -> Entitlement
	authRec := httptest.NewRecorder()
	h.ServeHTTP(authRec, httptest.NewRequest(http.MethodPost, "/v1/auth/google", bytes.NewBufferString(`{"id_token":"tok"}`)))
	if authRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on google auth, got %d body=%s", authRec.Code, authRec.Body.String())
	}
	var authBody struct {
		SessionToken string `json:"session_token"`
	}
	_ = json.Unmarshal(authRec.Body.Bytes(), &authBody)
	if authBody.SessionToken == "" {
		t.Fatal("expected non-empty session token")
	}

	// RevenueCat raw & Bearer secret match + unconfigured readyz check
	rcReq := httptest.NewRequest(http.MethodPost, "/v1/webhooks/revenuecat", bytes.NewBufferString(`{"event":{"id":"ev1","type":"RENEWAL","app_user_id":"sub_99","event_timestamp_ms":100}}`))
	rcReq.Header.Set("Authorization", "rc_secret_123")
	rcRec := httptest.NewRecorder()
	h.ServeHTTP(rcRec, rcReq)
	if rcRec.Code != http.StatusOK || repo.profile == nil || !repo.profile.IsPremium {
		t.Fatalf("expected raw secret RC webhook to grant premium, code=%d prof=%+v", rcRec.Code, repo.profile)
	}

	// /readyz stays healthy during 2h idle interval when within nextSyncDeadline
	readyRec := httptest.NewRecorder()
	h.ServeHTTP(readyRec, httptest.NewRequest(http.MethodGet, "/readyz", nil))
	if readyRec.Code != http.StatusOK {
		t.Fatalf("expected /readyz 200 off-peak within deadline, got %d", readyRec.Code)
	}

	// Custom SEA deeplink linker override check + /metrics prometheus labels check
	affRec := httptest.NewRecorder()
	h.ServeHTTP(affRec, httptest.NewRequest(http.MethodGet, "/v1/affiliate/offer?country=ID&club=Arsenal", nil))
	if !strings.Contains(affRec.Body.String(), "custom_linker") || !strings.Contains(affRec.Body.String(), "invl.io") {
		t.Fatalf("expected custom_linker SEA offer, got %s", affRec.Body.String())
	}
	metRec := httptest.NewRecorder()
	h.ServeHTTP(metRec, httptest.NewRequest(http.MethodGet, "/metrics", nil))
	if !strings.Contains(metRec.Body.String(), `fc_http_requests_total{status_class="2xx"`) {
		t.Fatalf("expected labeled prometheus counter in /metrics: %s", metRec.Body.String())
	}
}
