package httpapi

import (
	"context"
	"net/http"
	"strconv"
	"strings"
	"time"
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

func (s *Server) handleAdminTelemetrySnapshot(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	snap, err := s.cfg.Repo.GetAdminTelemetrySnapshot(r.Context())
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to load telemetry snapshot")
		return
	}
	writeJSON(w, http.StatusOK, snap)
}

func (s *Server) handleAdminRenewWebSub(w http.ResponseWriter, r *http.Request) {
	if s.cfg.RenewWebSub == nil {
		writeJSON(w, http.StatusAccepted, map[string]any{"queued": true, "renewed": 0})
		return
	}
	renewFn := s.cfg.RenewWebSub
	go func() {
		bgCtx, cancel := context.WithTimeout(context.Background(), 3*time.Minute)
		defer cancel()
		if cnt, err := renewFn(bgCtx); err != nil {
			s.logger.Warn("[ADMIN_WEBSUB_RENEW_ERR]", "err", err.Error())
		} else {
			s.logger.Info("[ADMIN_WEBSUB_RENEW_OK]", "renewed", cnt)
		}
	}()
	writeJSON(w, http.StatusAccepted, map[string]any{"queued": true})
}
