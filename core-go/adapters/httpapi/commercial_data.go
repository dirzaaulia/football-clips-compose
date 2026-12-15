package httpapi

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

func parsePagination(r *http.Request) (int, int) {
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	perPage, _ := strconv.Atoi(r.URL.Query().Get("per_page"))
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 20
	}
	if perPage > 50 {
		perPage = 50
	}
	return page, perPage
}

func writeEnvelopeWithETag(w http.ResponseWriter, r *http.Request, etagSource any, payload any, cacheSec int) {
	sumRaw, err := json.Marshal(etagSource)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "ENCODE_FAILED", "failed to encode response")
		return
	}
	sum := sha256.Sum256(sumRaw)
	etag := `"` + hex.EncodeToString(sum[:12]) + `"`
	w.Header().Set("ETag", etag)
	if cacheSec > 0 {
		w.Header().Set("Cache-Control", "public, max-age="+strconv.Itoa(cacheSec))
	}
	if strings.TrimSpace(r.Header.Get("If-None-Match")) == etag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	writeJSON(w, http.StatusOK, payload)
}

func (s *Server) handlePublicCompetitions(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	items, err := s.cfg.CommercialRepo.ListCompetitionsPublic(r.Context())
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load competitions")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, items, map[string]any{
		"data": items,
		"meta": domain.APIPageMeta{Page: 1, PerPage: len(items), Total: len(items), RequestID: reqID},
	}, 120)
}

func (s *Server) handlePublicMatches(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	page, perPage := parsePagination(r)
	query := parseCommercialMatchesQuery(r.URL.Query(), page, perPage)
	items, total, err := s.cfg.CommercialRepo.ListMatchesPublic(r.Context(), query)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load matches")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, items, map[string]any{
		"data": items,
		"meta": domain.APIPageMeta{Page: page, PerPage: perPage, Total: total, RequestID: reqID},
	}, 20)
}

// parseCommercialMatchesQuery maps public query params to a repository query;
// malformed optional filters are ignored rather than rejected.
func parseCommercialMatchesQuery(q url.Values, page, perPage int) ports.CommercialMatchesQuery {
	query := ports.CommercialMatchesQuery{
		Competition: q.Get("competition"),
		Status:      q.Get("status"),
		Page:        page,
		PerPage:     perPage,
	}
	if t, err := time.Parse("2006-01-02", strings.TrimSpace(q.Get("date_from"))); err == nil {
		query.DateFrom = &t
	}
	if t, err := time.Parse("2006-01-02", strings.TrimSpace(q.Get("date_to"))); err == nil {
		end := t.Add(24*time.Hour - time.Second)
		query.DateTo = &end
	}
	if tid, err := strconv.ParseInt(q.Get("team_id"), 10, 64); err == nil && tid > 0 {
		query.TeamID = tid
	}
	if hl := strings.TrimSpace(q.Get("has_highlight")); hl != "" {
		b := hl == "true" || hl == "1"
		query.HasHighlight = &b
	}
	return query
}

func (s *Server) handlePublicMatchByID(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	matchID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || matchID <= 0 {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "match id must be a positive integer")
		return
	}
	item, err := s.cfg.CommercialRepo.GetMatchByIDPublic(r.Context(), matchID)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load match")
		return
	}
	if item == nil {
		writeError(w, r, http.StatusNotFound, "MATCH_NOT_FOUND", "match not found")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, item, map[string]any{"data": item, "meta": map[string]any{"request_id": reqID}}, 20)
}

func (s *Server) handlePublicStandings(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	comp := strings.TrimSpace(r.URL.Query().Get("competition"))
	if comp == "" {
		writeError(w, r, http.StatusBadRequest, "COMPETITION_REQUIRED", "competition query parameter is required")
		return
	}
	season, _ := strconv.Atoi(r.URL.Query().Get("season"))
	items, err := s.cfg.CommercialRepo.ListStandingsPublic(r.Context(), comp, season)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load standings")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, items, map[string]any{
		"data": items,
		"meta": domain.APIPageMeta{Page: 1, PerPage: len(items), Total: len(items), RequestID: reqID},
	}, 60)
}

func (s *Server) handlePublicClubs(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	page, perPage := parsePagination(r)
	q := r.URL.Query()
	items, total, err := s.cfg.CommercialRepo.ListClubsPublic(r.Context(), q.Get("competition"), q.Get("q"), page, perPage)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load clubs")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, items, map[string]any{
		"data": items,
		"meta": domain.APIPageMeta{Page: page, PerPage: perPage, Total: total, RequestID: reqID},
	}, 120)
}

func (s *Server) handlePublicHighlights(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	page, perPage := parsePagination(r)
	q := r.URL.Query()
	embedOnly := q.Get("embeddable_only") == "true" || q.Get("embeddable_only") == "1"
	items, total, err := s.cfg.CommercialRepo.ListHighlightsPublic(r.Context(), q.Get("competition"), embedOnly, page, perPage)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load highlights")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, items, map[string]any{
		"data": items,
		"meta": domain.APIPageMeta{Page: page, PerPage: perPage, Total: total, RequestID: reqID},
	}, 30)
}

func (s *Server) handlePublicShorts(w http.ResponseWriter, r *http.Request) {
	if s.cfg.CommercialRepo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "STORE_UNAVAILABLE", "commercial data store unavailable")
		return
	}
	page, perPage := parsePagination(r)
	items, total, err := s.cfg.CommercialRepo.ListShortsPublic(r.Context(), r.URL.Query().Get("competition"), page, perPage)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load shorts")
		return
	}
	reqID, _ := r.Context().Value(reqIDKey{}).(string)
	writeEnvelopeWithETag(w, r, items, map[string]any{
		"data": items,
		"meta": domain.APIPageMeta{Page: page, PerPage: perPage, Total: total, RequestID: reqID},
	}, 60)
}

func (s *Server) handleBuyerUsage(w http.ResponseWriter, r *http.Request) {
	rec, _ := r.Context().Value(apiKeyCtxKey{}).(*domain.APIKeyRecord)
	if rec == nil || s.cfg.APIKeyRepo == nil {
		writeError(w, r, http.StatusUnauthorized, "API_KEY_REQUIRED", "buyer X-API-Key required")
		return
	}
	daily, err := s.cfg.APIKeyRepo.GetAPIKeyDailyUsage(r.Context(), rec.ID, 7)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "QUERY_FAILED", "failed to load usage")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"data": map[string]any{
			"key_prefix":  rec.KeyPrefix,
			"plan_tier":   rec.PlanTier,
			"rpm_limit":   rec.RPMLimit,
			"daily_quota": rec.DailyQuota,
			"status":      rec.Status,
			"history_7d":  daily,
		},
	})
}
