package espn

import (
	"context"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
)

func TestBuildDateList(t *testing.T) {
	tests := []struct {
		name     string
		from, to string
		want     []string
	}{
		{"empty range uses provider default", "", "", []string{""}},
		{"invalid input uses provider default", "bad", "2026-12-15", []string{""}},
		{"reversed range uses provider default", "2026-12-15", "2026-12-14", []string{""}},
		{"single day", "2026-12-15", "2026-12-15", []string{"20261215"}},
		{"yesterday and today", "2026-12-14", "2026-12-15", []string{"20261214", "20261215"}},
		{"month boundary", "2026-11-30", "2026-12-01", []string{"20261130", "20261201"}},
		{
			"long range is capped",
			"2026-12-01", "2026-12-31",
			[]string{"20261201", "20261202", "20261203", "20261204", "20261205", "20261206", "20261207"},
		},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := buildDateList(tc.from, tc.to); !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("buildDateList(%q, %q) = %v, want %v", tc.from, tc.to, got, tc.want)
			}
		})
	}
}

func TestFetchScoreboardNeverSendsDateRange(t *testing.T) {
	var hits atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if strings.Contains(r.URL.Query().Get("dates"), "-") {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"events":[]}`))
	}))
	defer srv.Close()

	c := NewClient()
	c.baseURL, c.fallbackBaseURL, c.coreBaseURL = srv.URL, srv.URL, ""

	if _, err := c.FetchScoreboard(context.Background(), []string{"PL"}, "2026-12-14", "2026-12-15"); err != nil {
		t.Fatalf("expected per-day requests to succeed, got %v", err)
	}
	if got := hits.Load(); got != 2 {
		t.Fatalf("expected 2 single-day requests, got %d", got)
	}
}

func TestShouldFailoverStatusIncludesBadRequest(t *testing.T) {
	for _, code := range []int{http.StatusBadRequest, http.StatusForbidden, http.StatusTooManyRequests, http.StatusBadGateway} {
		if !shouldFailoverStatus(code) {
			t.Fatalf("status %d should fail over", code)
		}
	}
	if shouldFailoverStatus(http.StatusNotFound) {
		t.Fatal("status 404 must not fail over")
	}
}
