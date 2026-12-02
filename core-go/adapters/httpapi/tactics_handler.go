package httpapi

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"time"
)

func (s *Server) handleGetMatchTactics(w http.ResponseWriter, r *http.Request) {
	if s.cfg.TacticsUC == nil {
		writeError(w, r, http.StatusServiceUnavailable, "TACTICS_UNAVAILABLE", "tactical analytics engine not configured")
		return
	}
	rawID := strings.TrimSpace(r.PathValue("id"))
	matchID, err := strconv.ParseInt(rawID, 10, 64)
	if err != nil || matchID <= 0 {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "valid numeric match id required")
		return
	}

	compCode := strings.TrimSpace(r.URL.Query().Get("code"))
	compSlug := strings.TrimSpace(r.URL.Query().Get("slug"))

	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()

	tactics, err := s.cfg.TacticsUC.Execute(ctx, matchID, compCode, compSlug)
	if err != nil {
		writeError(w, r, http.StatusBadGateway, "TACTICS_UPSTREAM_FAILED", err.Error())
		return
	}

	cacheHeader := "public, max-age=3600, stale-while-revalidate=86400"
	if tactics.Status == "IN_PLAY" || tactics.Status == "LIVE" || tactics.Status == "PAUSED" {
		cacheHeader = "public, max-age=30, stale-while-revalidate=60"
	} else if tactics.Status == "SCHEDULED" || tactics.Status == "TIMED" {
		cacheHeader = "public, max-age=180, stale-while-revalidate=600"
	}
	w.Header().Set("Cache-Control", cacheHeader)
	writeJSON(w, http.StatusOK, tactics)
}
