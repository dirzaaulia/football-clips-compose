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
