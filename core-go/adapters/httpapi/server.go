package httpapi

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"log/slog"
	"net"
	"net/http"
	"strings"
	"sync/atomic"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

// CycleHealthSnapshot captures daemon cycle freshness and quota metrics for /readyz and /metrics.
type CycleHealthSnapshot struct {
	LastSyncUnix             int64
	NextSyncDeadlineUnix     int64
	LastHighlightSuccessUnix int64
	PendingHighlightsCount   int64
	LastSyncOK               bool
	CycleRuns                int64
	CycleErrors              int64
	YouTubeQuotaDay          int
}

// Config configures the Go API Gateway HTTP server and security middleware.
type Config struct {
	Version             string
	ShadowMode          bool
	BootTime            time.Time
	RevenueCatSecret    string
	SessionJWTSecret    string
	GoogleClientID      string
	AdminToken          string
	AdminAllowedEmails  []string
	CFAccessTeamDomain  string
	CFAccessAudience    string
	PollPepper          string
	Repo                ports.GatewayRepository
	APIKeyRepo          ports.APIKeyRepository
	CommercialRepo      ports.CommercialDataRepository
	FirstPartyClientKey string
	OnAPIAbuse          func(ev any)
	TaxonomyRepo        ports.TaxonomyRepository
	FCMSubscriber       ports.FCMTopicSubscriber
	PollRepo            ports.PollRepository
	AffiliateRepo       ports.AffiliateRepository
	AffiliateLinker     ports.AffiliateDeeplinker
	TacticsUC           *usecases.GetMatchTacticsUseCase
	Purger              ports.CachePurger
	WebSubHandler       http.Handler
	RenewWebSub         func(ctx context.Context) (int, error)
	DiscordHandler      http.Handler
	MetricsSnapshot     func() CycleHealthSnapshot
	GoogleVerifier      GoogleTokenVerifier
	Logger              *slog.Logger
	RateLimitPerMin     int
}

type apiError struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	RequestID string `json:"request_id,omitempty"`
}

// Server exposes /livez, /readyz, /metrics, and /v1/* HTTP API endpoints.
type Server struct {
	cfg                                   Config
	logger                                *slog.Logger
	mux                                   *http.ServeMux
	limiter, reportLimiter, followLimiter *ipRateLimiter
	authLimiter, adminLimiter             *ipRateLimiter
	pollLimiter, tacticsLimiter           *ipRateLimiter
	telemetryLimiter, contactLimiter      *ipRateLimiter
	httpMetrics                           *httpMetricsCollector
	httpRequests                          atomic.Int64
	httpErrors                            atomic.Int64
	googleVerifier                        GoogleTokenVerifier
	cfVerifier                            *jwksVerifier
	memPolls                              *memPollStore
	pollIPGuard                           *pollDeviceGuard
	keyManager                            *apiKeyManager
	abuse                                 *abuseDetector
}

// NewServer builds the Go API Gateway HTTP handler.
func NewServer(cfg Config) *Server {
	cfg = withConfigDefaults(cfg)
	verifier, cfVerifier := buildIdentityVerifiers(cfg)
	s := &Server{
		cfg:              cfg,
		logger:           cfg.Logger,
		mux:              http.NewServeMux(),
		limiter:          newIPRateLimiter(cfg.RateLimitPerMin),
		reportLimiter:    newIPRateLimiter(15),
		followLimiter:    newIPRateLimiter(30),
		authLimiter:      newIPRateLimiter(15),
		adminLimiter:     newIPRateLimiter(120),
		pollLimiter:      newIPRateLimiter(10),
		tacticsLimiter:   newIPRateLimiter(30),
		telemetryLimiter: newIPRateLimiter(30),
		contactLimiter:   newIPRateLimiter(5),
		httpMetrics:      newHTTPMetricsCollector(),
		googleVerifier:   verifier,
		cfVerifier:       cfVerifier,
		memPolls:         newMemPollStore(),
		pollIPGuard:      newPollDeviceGuard(2),
	}
	if cfg.APIKeyRepo != nil {
		s.keyManager = newAPIKeyManager(cfg.APIKeyRepo)
		s.abuse = newAbuseDetector(cfg.APIKeyRepo, s.keyManager, cfg.Logger, func(ev domain.APIAbuseEvent) {
			if cfg.OnAPIAbuse != nil {
				cfg.OnAPIAbuse(ev)
			}
		})
	}
	s.registerRoutes()
	s.registerCommercialRoutes()
	return s
}

func normalizedCFAccessDomain(raw string) string {
	cleaned := strings.TrimSpace(raw)
	cleaned = strings.TrimPrefix(cleaned, "https://")
	cleaned = strings.TrimPrefix(cleaned, "http://")
	return strings.TrimRight(cleaned, "/")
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
	s.mux.HandleFunc("GET /v1/geo", s.handleGeoCountry)
	s.mux.HandleFunc("POST /v1/webhooks/revenuecat", s.handleRevenueCatWebhook)
	s.mux.HandleFunc("POST /v1/auth/google", s.handleGoogleAuth)
	s.mux.HandleFunc("GET /v1/me/entitlement", s.handleGetEntitlement)
	s.mux.HandleFunc("GET /v1/matches/{id}/tactics", s.handleGetMatchTactics)
	s.mux.HandleFunc("GET /v1/matches/{id}/playback", s.handleGetMatchPlayback)
	s.mux.HandleFunc("GET /v1/matches/{id}/poll", s.handleGetMatchPoll)
	s.mux.HandleFunc("POST /v1/matches/{id}/poll", s.handleVoteMatchPoll)
	s.mux.HandleFunc("GET /v1/matches/{id}/motm", s.handleGetMatchPoll)
	s.mux.HandleFunc("POST /v1/matches/{id}/motm", s.handleVoteMatchMotm)
	s.mux.HandleFunc("GET /v1/affiliate/offer", s.handleGetAffiliateOffer)
	s.mux.HandleFunc("GET /v1/affiliate/feed", s.handleGetAffiliateFeed)
	s.mux.HandleFunc("POST /v1/reports", s.handleCreateReport)
	s.mux.HandleFunc("POST /v1/contact", s.handleCreateContact)
	s.mux.HandleFunc("POST /v1/follows", s.handleUpsertFollow)
	s.mux.HandleFunc("DELETE /v1/follows", s.handleDeleteFollow)
	s.mux.HandleFunc("POST /v1/analytics/events", s.handleTrackEvent)
	s.mux.HandleFunc("POST /v1/crashes", s.handleReportCrash)
	s.mux.HandleFunc("POST /v1/admin/matches/{id}/override", s.requireAdmin(s.handleAdminOverrideMatch))
	s.mux.HandleFunc("POST /v1/admin/taxonomy", s.requireAdmin(s.handleAdminUpsertTaxonomy))
	s.mux.HandleFunc("POST /v1/admin/cache/purge", s.requireAdmin(s.handleAdminPurgeCache))
	s.mux.HandleFunc("GET /v1/admin/analytics", s.requireAdmin(s.handleAdminListAnalytics))
	s.mux.HandleFunc("GET /v1/admin/table/{name}", s.requireAdmin(s.handleAdminReadTable))
	s.mux.HandleFunc("GET /v1/admin/telemetry/snapshot", s.requireAdmin(s.handleAdminTelemetrySnapshot))
	s.mux.HandleFunc("POST /v1/admin/websub/renew", s.requireAdmin(s.handleAdminRenewWebSub))
	s.mux.HandleFunc("POST /v1/admin/telemetry/clear", s.requireAdmin(s.handleAdminClearTelemetry))
	if s.cfg.WebSubHandler != nil {
		s.mux.Handle("/websub", s.cfg.WebSubHandler)
	}
	if s.cfg.DiscordHandler != nil {
		s.mux.Handle("/api/discord/interactions", s.cfg.DiscordHandler)
	}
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
	peerHost, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		peerHost = r.RemoteAddr
	}
	if realIP := strings.TrimSpace(r.Header.Get("X-Real-IP")); realIP != "" && isTrustedProxyPeer(peerHost) {
		if parsed := net.ParseIP(realIP); parsed != nil {
			return parsed.String()
		}
	}
	return peerHost
}

var dockerBridgeCIDR = func() *net.IPNet {
	_, n, _ := net.ParseCIDR("172.17.0.0/16")
	return n
}()

func isTrustedProxyPeer(host string) bool {
	ip := net.ParseIP(strings.TrimSpace(host))
	if ip == nil {
		return false
	}
	return ip.IsLoopback() || (dockerBridgeCIDR != nil && dockerBridgeCIDR.Contains(ip))
}

func (s *Server) handleGeoCountry(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	for _, raw := range []string{r.Header.Get("CF-IPCountry"), r.Header.Get("X-App-Country")} {
		cc := strings.ToUpper(strings.TrimSpace(raw))
		if len(cc) == 2 && cc != "XX" && cc != "T1" && cc[0] >= 'A' && cc[0] <= 'Z' && cc[1] >= 'A' && cc[1] <= 'Z' {
			writeJSON(w, http.StatusOK, map[string]any{"country": cc})
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"country": nil})
}
