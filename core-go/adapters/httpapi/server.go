package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

// CycleHealthSnapshot captures daemon cycle freshness and quota metrics for /readyz and /metrics.
type CycleHealthSnapshot struct {
	LastSyncUnix    int64
	LastSyncOK      bool
	CycleRuns       int64
	CycleErrors     int64
	YouTubeQuotaDay int
}

// Config configures the Go API Gateway HTTP server and security middleware.
type Config struct {
	Version               string
	ShadowMode            bool
	BootTime              time.Time
	RevenueCatSecret      string
	SessionJWTSecret      string
	GoogleClientID        string
	AdminToken            string
	CFAccessTeamDomain    string
	CFAccessAudience      string
	Repo                  ports.GatewayRepository
	TaxonomyRepo          ports.TaxonomyRepository
	PollRepo              ports.PollRepository
	TacticsUC             *usecases.GetMatchTacticsUseCase
	Purger                ports.CachePurger
	WebSubHandler      http.Handler
	RenewWebSub        func(ctx context.Context) (int, error)
	DiscordHandler     http.Handler
	MetricsSnapshot    func() CycleHealthSnapshot
	GoogleVerifier     GoogleTokenVerifier
	Logger             *slog.Logger
	RateLimitPerMin    int
}

type apiError struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	RequestID string `json:"request_id,omitempty"`
}

// Server exposes /livez, /readyz, /metrics, and /v1/* HTTP API endpoints.
type Server struct {
	cfg            Config
	logger         *slog.Logger
	mux            *http.ServeMux
	limiter        *ipRateLimiter
	reportLimiter  *ipRateLimiter
	followLimiter  *ipRateLimiter
	httpRequests   atomic.Int64
	httpErrors     atomic.Int64
	googleVerifier GoogleTokenVerifier
	cfVerifier     *jwksVerifier
	memPolls       *memPollStore
}

// NewServer builds the Go API Gateway HTTP handler.
func NewServer(cfg Config) *Server {
	if cfg.Logger == nil {
		cfg.Logger = slog.Default()
	}
	if cfg.BootTime.IsZero() {
		cfg.BootTime = time.Now().UTC()
	}
	if cfg.RateLimitPerMin <= 0 {
		cfg.RateLimitPerMin = 120
	}
	verifier := cfg.GoogleVerifier
	if verifier == nil && cfg.GoogleClientID != "" {
		verifier = newJWKSGoogleVerifier(cfg.GoogleClientID)
	}
	var cfVerifier *jwksVerifier
	if strings.TrimSpace(cfg.CFAccessTeamDomain) != "" {
		cfVerifier = newJWKSVerifier(fmt.Sprintf("https://%s/cdn-cgi/access/certs", strings.TrimPrefix(cfg.CFAccessTeamDomain, "https://")))
	}
	s := &Server{
		cfg:            cfg,
		logger:         cfg.Logger,
		mux:            http.NewServeMux(),
		limiter:        newIPRateLimiter(cfg.RateLimitPerMin),
		reportLimiter:  newIPRateLimiter(15),
		followLimiter:  newIPRateLimiter(30),
		googleVerifier: verifier,
		cfVerifier:     cfVerifier,
		memPolls:       newMemPollStore(),
	}
	s.registerRoutes()
	return s
}

// Handler returns the wrapped root http.Handler with request ID, logging, and rate limiting.
func (s *Server) Handler() http.Handler {
	return s.withMiddleware(s.mux)
}

func (s *Server) registerRoutes() {
	s.mux.HandleFunc("GET /livez", s.handleLivez)
	s.mux.HandleFunc("GET /readyz", s.handleReadyz)
	s.mux.HandleFunc("GET /health", s.handleReadyz)
	s.mux.HandleFunc("GET /metrics", s.handleMetrics)

	s.mux.HandleFunc("POST /v1/webhooks/revenuecat", s.handleRevenueCatWebhook)
	s.mux.HandleFunc("POST /v1/auth/google", s.handleGoogleAuth)
	s.mux.HandleFunc("GET /v1/me/entitlement", s.handleGetEntitlement)
	s.mux.HandleFunc("GET /v1/matches/{id}/tactics", s.handleGetMatchTactics)
	s.mux.HandleFunc("GET /v1/matches/{id}/poll", s.handleGetMatchPoll)
	s.mux.HandleFunc("POST /v1/matches/{id}/poll", s.handleVoteMatchPoll)
	s.mux.HandleFunc("GET /v1/matches/{id}/motm", s.handleGetMatchPoll)
	s.mux.HandleFunc("POST /v1/matches/{id}/motm", s.handleVoteMatchMotm)

	s.mux.HandleFunc("POST /v1/reports", s.handleCreateReport)
	s.mux.HandleFunc("POST /v1/follows", s.handleUpsertFollow)
	s.mux.HandleFunc("DELETE /v1/follows", s.handleDeleteFollow)
	s.mux.HandleFunc("POST /v1/analytics/events", s.handleTrackEvent)
	s.mux.HandleFunc("POST /v1/crashes", s.handleReportCrash)

	s.mux.HandleFunc("POST /v1/admin/matches/{id}/override", s.requireAdmin(s.handleAdminOverrideMatch))
	s.mux.HandleFunc("POST /v1/admin/taxonomy", s.requireAdmin(s.handleAdminUpsertTaxonomy))
	s.mux.HandleFunc("POST /v1/admin/cache/purge", s.requireAdmin(s.handleAdminPurgeCache))
	s.mux.HandleFunc("GET /v1/admin/analytics", s.requireAdmin(s.handleAdminListAnalytics))
	s.mux.HandleFunc("GET /v1/admin/table/{name}", s.requireAdmin(s.handleAdminReadTable))
	s.mux.HandleFunc("POST /v1/admin/websub/renew", s.requireAdmin(s.handleAdminRenewWebSub))
	s.mux.HandleFunc("POST /v1/admin/telemetry/clear", s.requireAdmin(s.handleAdminClearTelemetry))

	if s.cfg.WebSubHandler != nil {
		s.mux.Handle("/websub", s.cfg.WebSubHandler)
	}
	if s.cfg.DiscordHandler != nil {
		s.mux.Handle("/api/discord/interactions", s.cfg.DiscordHandler)
	}
}

func (s *Server) handleLivez(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":     "alive",
		"version":    s.cfg.Version,
		"uptime_sec": time.Since(s.cfg.BootTime).Seconds(),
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
		writeError(w, r, http.StatusServiceUnavailable, "DB_PING_FAILED", err.Error())
		return
	}
	snap := s.snapshotMetrics()
	stale := snap.LastSyncUnix > 0 && time.Since(time.Unix(snap.LastSyncUnix, 0)) > 5*time.Minute
	status := http.StatusOK
	state := "ready"
	if stale {
		status = http.StatusServiceUnavailable
		state = "stale_sync"
	}
	writeJSON(w, status, struct {
		Status     string  `json:"status"`
		ShadowMode bool    `json:"shadow_mode"`
		Version    string  `json:"version"`
		UptimeSec  float64 `json:"uptime_sec"`
		LastSync   int64   `json:"last_sync_unix"`
	}{state, s.cfg.ShadowMode, s.cfg.Version, time.Since(s.cfg.BootTime).Seconds(), snap.LastSyncUnix})
}

func (s *Server) handleMetrics(w http.ResponseWriter, _ *http.Request) {
	snap := s.snapshotMetrics()
	var pool ports.PoolMetrics
	if s.cfg.Repo != nil {
		pool = s.cfg.Repo.PoolStats()
	}
	w.Header().Set("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
	_, _ = fmt.Fprintf(w,
		"# TYPE fc_http_requests_total counter\nfc_http_requests_total %d\n"+
			"# TYPE fc_http_errors_total counter\nfc_http_errors_total %d\n"+
			"# TYPE fc_cycle_runs_total counter\nfc_cycle_runs_total %d\n"+
			"# TYPE fc_cycle_errors_total counter\nfc_cycle_errors_total %d\n"+
			"# TYPE fc_youtube_quota_used gauge\nfc_youtube_quota_used %d\n"+
			"# TYPE fc_pgx_pool_total_conns gauge\nfc_pgx_pool_total_conns %d\n"+
			"# TYPE fc_pgx_pool_idle_conns gauge\nfc_pgx_pool_idle_conns %d\n"+
			"# TYPE fc_pgx_pool_acquired_conns gauge\nfc_pgx_pool_acquired_conns %d\n",
		s.httpRequests.Load(), s.httpErrors.Load(), snap.CycleRuns, snap.CycleErrors,
		snap.YouTubeQuotaDay, pool.TotalConns, pool.IdleConns, pool.AcquiredConn,
	)
}

func (s *Server) snapshotMetrics() CycleHealthSnapshot {
	if s.cfg.MetricsSnapshot == nil {
		return CycleHealthSnapshot{}
	}
	return s.cfg.MetricsSnapshot()
}

type reqIDKey struct{}

func newRequestID() string {
	var b [8]byte
	_, _ = rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, r *http.Request, status int, code, msg string) {
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeJSON(w, status, apiError{Code: code, Message: msg, RequestID: reqID})
}

func clientIP(r *http.Request) string {
	if realIP := strings.TrimSpace(r.Header.Get("X-Real-IP")); realIP != "" {
		return realIP
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	return r.RemoteAddr
}
