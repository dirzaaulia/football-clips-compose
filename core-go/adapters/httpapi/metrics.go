package httpapi

import (
	"context"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/ports"
)

var latencyBuckets = [...]float64{0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0}

type httpMetricsCollector struct {
	mu           sync.Mutex
	requests     map[metricKey]int64
	bucketCounts [len(latencyBuckets) + 1]int64
	durationSum  float64
	durationCnt  int64
}

type metricKey struct {
	statusClass string
	route       string
}

func newHTTPMetricsCollector() *httpMetricsCollector {
	return &httpMetricsCollector{requests: make(map[metricKey]int64)}
}

func (m *httpMetricsCollector) record(status int, path string, elapsed time.Duration) {
	cls := statusClass(status)
	route := canonicalMetricRoute(path)
	sec := elapsed.Seconds()

	m.mu.Lock()
	m.requests[metricKey{statusClass: cls, route: route}]++
	for i, bound := range latencyBuckets {
		if sec <= bound {
			m.bucketCounts[i]++
		}
	}
	m.bucketCounts[len(latencyBuckets)]++
	m.durationSum += sec
	m.durationCnt++
	m.mu.Unlock()
}

func (m *httpMetricsCollector) formatPrometheus() string {
	m.mu.Lock()
	keys := make([]metricKey, 0, len(m.requests))
	for k := range m.requests {
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		if keys[i].route != keys[j].route {
			return keys[i].route < keys[j].route
		}
		return keys[i].statusClass < keys[j].statusClass
	})
	var b strings.Builder
	b.WriteString("# TYPE fc_http_requests_total counter\n")
	for _, k := range keys {
		fmt.Fprintf(&b, "fc_http_requests_total{status_class=%q,route=%q} %d\n", k.statusClass, k.route, m.requests[k])
	}
	b.WriteString("# TYPE fc_http_request_duration_seconds histogram\n")
	for i, bound := range latencyBuckets {
		fmt.Fprintf(&b, "fc_http_request_duration_seconds_bucket{le=\"%g\"} %d\n", bound, m.bucketCounts[i])
	}
	fmt.Fprintf(&b, "fc_http_request_duration_seconds_bucket{le=\"+Inf\"} %d\n", m.bucketCounts[len(latencyBuckets)])
	fmt.Fprintf(&b, "fc_http_request_duration_seconds_sum %.6f\n", m.durationSum)
	fmt.Fprintf(&b, "fc_http_request_duration_seconds_count %d\n", m.durationCnt)
	m.mu.Unlock()
	return b.String()
}

func statusClass(code int) string {
	switch {
	case code >= 500:
		return "5xx"
	case code >= 400:
		return "4xx"
	case code >= 300:
		return "3xx"
	default:
		return "2xx"
	}
}

func canonicalMetricRoute(path string) string {
	switch {
	case path == "/livez" || path == "/readyz" || path == "/health" || path == "/metrics":
		return path
	case strings.HasPrefix(path, "/v1/matches/") && strings.HasSuffix(path, "/tactics"):
		return "/v1/matches/{id}/tactics"
	case strings.HasPrefix(path, "/v1/matches/") && strings.HasSuffix(path, "/poll"):
		return "/v1/matches/{id}/poll"
	case strings.HasPrefix(path, "/v1/matches/") && strings.HasSuffix(path, "/motm"):
		return "/v1/matches/{id}/motm"
	case strings.HasPrefix(path, "/v1/admin/"):
		return "/v1/admin/*"
	case strings.HasPrefix(path, "/v1/"):
		return path
	case path == "/websub" || path == "/api/discord/interactions":
		return path
	default:
		return "other"
	}
}

func (s *Server) handleLivez(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status": "alive", "version": s.cfg.Version, "uptime_sec": time.Since(s.cfg.BootTime).Seconds(),
	})
}

func (s *Server) handleReadyz(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository not configured")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	if err := s.cfg.Repo.Ping(ctx); err != nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_PING_FAILED", "database ping failed")
		return
	}
	snap := s.snapshotMetrics()
	status, state := http.StatusOK, "ready"
	if isSyncStale(snap, s.cfg.BootTime, time.Now().UTC()) {
		status, state = http.StatusServiceUnavailable, "stale_sync"
	}
	writeJSON(w, status, map[string]any{
		"status": state, "shadow_mode": s.cfg.ShadowMode, "version": s.cfg.Version,
		"uptime_sec": time.Since(s.cfg.BootTime).Seconds(), "last_sync_unix": snap.LastSyncUnix,
	})
}

func isSyncStale(snap CycleHealthSnapshot, bootTime, now time.Time) bool {
	if snap.LastSyncUnix <= 0 {
		return !bootTime.IsZero() && now.Sub(bootTime) > 2*time.Minute
	}
	if snap.NextSyncDeadlineUnix > 0 {
		return now.After(time.Unix(snap.NextSyncDeadlineUnix, 0).Add(10 * time.Minute))
	}
	return now.Sub(time.Unix(snap.LastSyncUnix, 0)) > (2*time.Hour + 15*time.Minute)
}

func (s *Server) handleMetrics(w http.ResponseWriter, _ *http.Request) {
	snap := s.snapshotMetrics()
	var pool ports.PoolMetrics
	if s.cfg.Repo != nil {
		pool = s.cfg.Repo.PoolStats()
	}
	w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
	_, _ = fmt.Fprintf(w,
		"%s# TYPE fc_http_errors_total counter\nfc_http_errors_total %d\n"+
			"# TYPE fc_cycle_runs_total counter\nfc_cycle_runs_total %d\n"+
			"# TYPE fc_cycle_errors_total counter\nfc_cycle_errors_total %d\n"+
			"# TYPE fc_sync_last_success_timestamp_seconds gauge\nfc_sync_last_success_timestamp_seconds %d\n"+
			"# TYPE fc_highlight_last_success_timestamp_seconds gauge\nfc_highlight_last_success_timestamp_seconds %d\n"+
			"# TYPE fc_highlight_pending_count gauge\nfc_highlight_pending_count %d\n"+
			"# TYPE fc_youtube_quota_used gauge\nfc_youtube_quota_used %d\n"+
			"# TYPE fc_pgx_pool_total_conns gauge\nfc_pgx_pool_total_conns %d\n"+
			"# TYPE fc_pgx_pool_idle_conns gauge\nfc_pgx_pool_idle_conns %d\n"+
			"# TYPE fc_pgx_pool_acquired_conns gauge\nfc_pgx_pool_acquired_conns %d\n",
		s.httpMetrics.formatPrometheus(), s.httpErrors.Load(), snap.CycleRuns, snap.CycleErrors,
		snap.LastSyncUnix, snap.LastHighlightSuccessUnix, snap.PendingHighlightsCount,
		snap.YouTubeQuotaDay, pool.TotalConns, pool.IdleConns, pool.AcquiredConn,
	)
}
