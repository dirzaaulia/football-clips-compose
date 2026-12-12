package httpapi

import (
	"net/http"
	"strconv"
	"strings"
)

func (s *Server) handleGetMatchPlayback(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	matchID, err := strconv.ParseInt(strings.TrimSpace(r.PathValue("id")), 10, 64)
	if err != nil || matchID <= 0 {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "valid match id is required")
		return
	}
	country := resolveRequestCountry(r)
	res, err := s.cfg.Repo.GetMatchPlayback(r.Context(), matchID, country)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to resolve match playback")
		return
	}
	w.Header().Set("Cache-Control", "private, max-age=60")
	writeJSON(w, http.StatusOK, res)
}

func resolveRequestCountry(r *http.Request) string {
	candidates := []string{
		r.URL.Query().Get("country"),
		r.Header.Get("CF-IPCountry"),
		r.Header.Get("X-App-Country"),
	}
	for _, raw := range candidates {
		cc := strings.ToUpper(strings.TrimSpace(raw))
		if len(cc) == 2 && cc != "XX" && cc != "T1" && cc[0] >= 'A' && cc[0] <= 'Z' && cc[1] >= 'A' && cc[1] <= 'Z' {
			return cc
		}
	}
	return ""
}
