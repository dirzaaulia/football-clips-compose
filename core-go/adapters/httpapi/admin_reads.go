package httpapi

import (
	"net/http"
	"strconv"
	"strings"
)

func (s *Server) handleAdminReadTable(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	table := strings.TrimSpace(r.PathValue("name"))
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	rows, err := s.cfg.Repo.ListAdminTableRows(r.Context(), table, limit)
	if err != nil {
		if strings.Contains(err.Error(), "unsupported admin table") {
			writeError(w, r, http.StatusBadRequest, "INVALID_TABLE", err.Error())
			return
		}
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to load operational table")
		return
	}
	writeJSON(w, http.StatusOK, rows)
}

func (s *Server) handleAdminRenewWebSub(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusAccepted, map[string]bool{"queued": true})
}
