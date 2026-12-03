package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRevenueCatNonRenewingTipJarGuard(t *testing.T) {
	cases := []struct {
		name           string
		entitlementIDs []string
		wantPremium    bool
		wantUpdate     bool
	}{
		{name: "tip_jar_empty_entitlements", entitlementIDs: nil, wantPremium: false, wantUpdate: false},
		{name: "tip_jar_other_key", entitlementIDs: []string{"tip_coffee"}, wantPremium: false, wantUpdate: false},
		{name: "pro_lifetime_remove_ads", entitlementIDs: []string{"remove_ads"}, wantPremium: true, wantUpdate: true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			gotPremium, gotUpdate := mapRevenueCatEntitlement("NON_RENEWING_PURCHASE", "", tc.entitlementIDs)
			if gotPremium != tc.wantPremium || gotUpdate != tc.wantUpdate {
				t.Fatalf("got (%v, %v), want (%v, %v)", gotPremium, gotUpdate, tc.wantPremium, tc.wantUpdate)
			}
		})
	}
}

func TestRevenueCatWebhookTipJarHTTPDeduplicatesWithoutPremium(t *testing.T) {
	repo := &stubGatewayRepo{}
	srv := NewServer(Config{Repo: repo, RevenueCatSecret: "rc_secret_123"})

	body := []byte(`{"event":{"id":"evt_tip_1","type":"NON_RENEWING_PURCHASE","app_user_id":"usr_1","entitlement_ids":[],"event_timestamp_ms":1700000000000}}`)
	req := httptest.NewRequest(http.MethodPost, "/v1/webhooks/revenuecat", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer rc_secret_123")
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var resp struct {
		Received bool `json:"received"`
		Updated  bool `json:"updated"`
	}
	if err := json.NewDecoder(rec.Body).Decode(&resp); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if !resp.Received || resp.Updated {
		t.Fatalf("expected received=true updated=false for Tip Jar, got %+v", resp)
	}
	if repo.profile != nil || !repo.claimedIDs["evt_tip_1"] {
		t.Fatalf("expected event claimed without granting premium, got profile=%+v claimed=%v", repo.profile, repo.claimedIDs["evt_tip_1"])
	}
}
