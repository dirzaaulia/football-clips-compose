package affiliate

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestNewInvolveAsiaFromEnvDisabledWithoutCreds(t *testing.T) {
	t.Setenv("INVOLVE_ASIA_API_KEY", "")
	t.Setenv("INVOLVE_ASIA_API_SECRET", "")
	if got := NewInvolveAsiaFromEnv(); got != nil {
		t.Fatalf("expected nil client without credentials, got %+v", got)
	}
}

func TestGenerateDeeplinkCachesTokenAndLink(t *testing.T) {
	var authCalls, linkCalls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/authenticate":
			authCalls.Add(1)
			_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]string{"token": "tok-123"}})
		case "/deeplink/generate":
			linkCalls.Add(1)
			_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]string{"tracking_link": "https://invl.io/abc"}})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	t.Setenv("INVOLVE_ASIA_API_KEY", "k")
	t.Setenv("INVOLVE_ASIA_API_SECRET", "s")
	t.Setenv("INVOLVE_ASIA_API_URL", srv.URL)
	client := NewInvolveAsiaFromEnv()
	if client == nil {
		t.Fatal("expected initialized client")
	}

	first, err := client.GenerateDeeplink(context.Background(), "ID", "https://shopee.co.id/arsenal")
	if err != nil || first != "https://invl.io/abc" {
		t.Fatalf("first deeplink failed: link=%q err=%v", first, err)
	}
	second, err := client.GenerateDeeplink(context.Background(), "id", "https://shopee.co.id/arsenal")
	if err != nil || second != first {
		t.Fatalf("cached deeplink failed: link=%q err=%v", second, err)
	}
	if authCalls.Load() != 1 || linkCalls.Load() != 1 {
		t.Fatalf("expected cached token & link (1 auth, 1 link), got auth=%d link=%d", authCalls.Load(), linkCalls.Load())
	}
}

func TestGenerateDeeplinkUpstreamError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/authenticate" {
			_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]string{"token": "tok-123"}})
			return
		}
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer srv.Close()

	t.Setenv("INVOLVE_ASIA_API_KEY", "k")
	t.Setenv("INVOLVE_ASIA_API_SECRET", "s")
	t.Setenv("INVOLVE_ASIA_API_URL", srv.URL)
	client := NewInvolveAsiaFromEnv()

	link, err := client.GenerateDeeplink(context.Background(), "MY", "https://shopee.com.my/kit")
	if err == nil || link != "" {
		t.Fatalf("expected error on 502 upstream, got link=%q err=%v", link, err)
	}
}
