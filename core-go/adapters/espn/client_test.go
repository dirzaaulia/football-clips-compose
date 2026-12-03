package espn

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestFetchScoreboardBackoffAndSummary(t *testing.T) {
	var hits atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/eng.1/scoreboard":
			_, _ = w.Write([]byte(`{"events":[{"id":"401841330","date":"2026-11-28T15:00Z","status":{"displayClock":"FT","type":{"state":"post","detail":"FT"}},"competitions":[{"competitors":[{"homeAway":"home","score":"2","team":{"id":"359","displayName":"Arsenal"}},{"homeAway":"away","score":"1","team":{"id":"363","displayName":"Chelsea"}}]}]}]}`))
		case "/eng.1/summary":
			_, _ = w.Write([]byte(`{"header":{"competitions":[{"status":{"displayClock":"78'","type":{"state":"in","detail":"78'"}}}]}}`))
		case "/esp.1/scoreboard":
			w.WriteHeader(http.StatusTooManyRequests)
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	c := NewClient()
	c.baseURL = srv.URL
	c.fallbackBaseURL = srv.URL
	c.coreBaseURL = ""

	matches, err := c.FetchScoreboard(context.Background(), []string{"PL"}, "2026-11-28", "2026-11-28")
	if err != nil || len(matches) != 1 || matches[0].ID != 401841330 {
		t.Fatalf("unexpected scoreboard matches=%+v err=%v", matches, err)
	}

	_, _ = c.FetchScoreboard(context.Background(), []string{"PD"}, "2026-11-28", "2026-11-28")
	if !c.isBackedOff("esp.1") {
		t.Fatal("expected HTTP 429 on esp.1 to trigger league backoff")
	}

	summary, err := c.FetchMatchSummary(context.Background(), 401841330, "PL")
	if err != nil || summary.Status != "IN_PLAY" || summary.DisplayClock != "78'" {
		t.Fatalf("unexpected match summary=%+v err=%v", summary, err)
	}
}

func TestFetchScoreboardAutoFailoverOn403AndTotalFailureError(t *testing.T) {
	primary := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusForbidden)
	}))
	defer primary.Close()

	fallback := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"events":[{"id":"401879222","date":"2026-12-02T19:30Z","status":{"displayClock":"FT","type":{"state":"post","detail":"FT"}},"competitions":[{"competitors":[{"homeAway":"home","score":"1","team":{"id":"363","displayName":"Chelsea"}},{"homeAway":"away","score":"0","team":{"id":"384","displayName":"Crystal Palace"}}]}]}]}`))
	}))
	defer fallback.Close()

	c := NewClient()
	c.baseURL = primary.URL
	c.fallbackBaseURL = fallback.URL
	c.coreBaseURL = ""

	matches, err := c.FetchScoreboard(context.Background(), []string{"PL"}, "2026-12-02", "2026-12-02")
	if err != nil || len(matches) != 1 || matches[0].ID != 401879222 {
		t.Fatalf("expected 403 failover to return Chelsea match, got matches=%+v err=%v", matches, err)
	}

	// If both hosts return 403, FetchScoreboard must return a non-nil error (never silent total=0)
	c2 := NewClient()
	c2.baseURL = primary.URL
	c2.fallbackBaseURL = primary.URL
	c2.coreBaseURL = ""
	if _, err := c2.FetchScoreboard(context.Background(), []string{"PL"}, "2026-12-02", "2026-12-02"); err == nil {
		t.Fatal("expected non-nil error when all ESPN hosts return 403")
	}
}
