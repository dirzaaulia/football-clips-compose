package httpapi

import (
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/netip"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var tailscaleCGNAT = netip.MustParsePrefix("100.64.0.0/10")

func (s *Server) requireAdmin(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.isAuthorizedAdmin(r) {
			next(w, r)
			return
		}
		writeError(w, r, http.StatusUnauthorized, "ADMIN_UNAUTHORIZED", "admin authentication required")
	}
}

func (s *Server) isAuthorizedAdmin(r *http.Request) bool {
	if s.isAuthorizedTailscaleAdmin(r) {
		return true
	}
	if s.cfg.AdminToken != "" && constantTimeBearerMatch(r.Header.Get("Authorization"), s.cfg.AdminToken) {
		return true
	}
	cfJWT := strings.TrimSpace(r.Header.Get("Cf-Access-Jwt-Assertion"))
	if cfJWT != "" && s.cfg.CFAccessAudience != "" && s.cfg.CFAccessTeamDomain != "" {
		return s.verifyCloudflareAccessJWT(r, cfJWT)
	}
	return s.verifyAdminSessionBearer(r)
}

func isTailscalePeerRequest(r *http.Request) bool {
	if strings.TrimSpace(r.Header.Get("CF-Connecting-IP")) != "" {
		return false
	}
	host, _, err := net.SplitHostPort(strings.TrimSpace(r.RemoteAddr))
	if err != nil {
		host = strings.TrimSpace(r.RemoteAddr)
	}
	addr, err := netip.ParseAddr(host)
	if err != nil {
		return false
	}
	return tailscaleCGNAT.Contains(addr) || addr.IsLoopback()
}

func (s *Server) isAuthorizedTailscaleAdmin(r *http.Request) bool {
	if !isTailscalePeerRequest(r) || len(s.cfg.AdminAllowedEmails) == 0 {
		return false
	}
	login := strings.TrimSpace(r.Header.Get("Tailscale-User-Login"))
	return login != "" && s.isAllowedAdminEmail(login)
}

func (s *Server) verifyAdminSessionBearer(r *http.Request) bool {
	if len(s.cfg.AdminAllowedEmails) == 0 || strings.TrimSpace(s.cfg.SessionJWTSecret) == "" {
		return false
	}
	authz := strings.TrimSpace(r.Header.Get("Authorization"))
	if !strings.HasPrefix(authz, "Bearer ") {
		return false
	}
	tok := strings.TrimSpace(strings.TrimPrefix(authz, "Bearer "))
	_, email, err := verifySessionJWT(s.cfg.SessionJWTSecret, tok)
	if err != nil || strings.TrimSpace(email) == "" {
		return false
	}
	return s.isAllowedAdminEmail(email)
}

func (s *Server) isAllowedAdminEmail(email string) bool {
	normalized := strings.ToLower(strings.TrimSpace(email))
	for _, allowed := range s.cfg.AdminAllowedEmails {
		if normalized != "" && normalized == strings.ToLower(strings.TrimSpace(allowed)) {
			return true
		}
	}
	return false
}

func (s *Server) verifyCloudflareAccessJWT(r *http.Request, rawJWT string) bool {
	if s.cfVerifier == nil {
		return false
	}
	var claims struct {
		Aud   []string `json:"aud"`
		Iss   string   `json:"iss"`
		Email string   `json:"email"`
		Exp   int64    `json:"exp"`
		Nbf   int64    `json:"nbf"`
	}
	if err := s.cfVerifier.verifyRS256JWT(r.Context(), rawJWT, &claims); err != nil {
		return false
	}
	now := time.Now().Unix()
	if now >= claims.Exp || (claims.Nbf > 0 && now < claims.Nbf) {
		return false
	}
	expectedIss := "https://" + normalizedCFAccessDomain(s.cfg.CFAccessTeamDomain)
	if strings.TrimRight(claims.Iss, "/") != expectedIss {
		return false
	}
	if !slices.Contains(claims.Aud, s.cfg.CFAccessAudience) {
		return false
	}
	return len(s.cfg.AdminAllowedEmails) > 0 && s.isAllowedAdminEmail(claims.Email)
}

func (s *Server) handleAdminOverrideMatch(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	matchID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || matchID <= 0 {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "invalid match id")
		return
	}
	var body struct {
		HighlightVideoID string `json:"highlight_video_id"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 16<<10)).Decode(&body); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid request body")
		return
	}
	if err := s.cfg.Repo.OverrideMatchHighlight(r.Context(), matchID, strings.TrimSpace(body.HighlightVideoID)); err != nil {
		writeError(w, r, http.StatusBadRequest, "OVERRIDE_FAILED", err.Error())
		return
	}
	if s.cfg.Purger != nil {
		s.cfg.Purger.PurgeMatchesCache(r.Context())
	}
	writeJSON(w, http.StatusOK, map[string]any{"updated": true, "match_id": matchID})
}

func (s *Server) handleAdminUpsertTaxonomy(w http.ResponseWriter, r *http.Request) {
	if s.cfg.TaxonomyRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "taxonomy repository unavailable")
		return
	}
	var entry domain.TaxonomyEntry
	if err := json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&entry); err != nil || strings.TrimSpace(entry.ID) == "" {
		writeError(w, r, http.StatusBadRequest, "INVALID_TAXONOMY", "valid taxonomy entry is required")
		return
	}
	if err := s.cfg.TaxonomyRepo.UpsertTaxonomyEntry(r.Context(), entry); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"saved": true, "id": entry.ID})
}

func (s *Server) handleAdminPurgeCache(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Purger != nil {
		s.cfg.Purger.PurgeMatchesCache(r.Context())
	}
	writeJSON(w, http.StatusOK, map[string]bool{"purged": true})
}

func (s *Server) handleAdminListAnalytics(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	rows, err := s.cfg.Repo.ListRecentAnalytics(r.Context(), limit)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to load analytics")
		return
	}
	writeJSON(w, http.StatusOK, rows)
}

func (s *Server) handleAdminClearTelemetry(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	if err := s.cfg.Repo.ClearTelemetryEvents(r.Context()); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to clear telemetry events")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"cleared": true})
}
