package httpapi

import (
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var youtubeIDRx = regexp.MustCompile(`^[A-Za-z0-9_-]{6,20}$`)

func (s *Server) handleCreateReport(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	var in domain.HighlightReportInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 32<<10)).Decode(&in); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid report json")
		return
	}
	if in.MatchID <= 0 || !youtubeIDRx.MatchString(in.ReportedVideoID) || strings.TrimSpace(in.Reason) == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "match_id, valid reported_video_id, and reason are required")
		return
	}
	id, err := s.cfg.Repo.InsertHighlightReport(r.Context(), in)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to save report")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id, "status": "pending"})
}

func (s *Server) handleUpsertFollow(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	var in domain.ClubFollowInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 16<<10)).Decode(&in); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid follow payload")
		return
	}
	if strings.TrimSpace(in.DeviceID) == "" || in.ClubID <= 0 || strings.TrimSpace(in.Platform) == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "device_id, club_id, and platform are required")
		return
	}
	if err := s.cfg.Repo.UpsertClubFollow(r.Context(), in); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to persist club follow")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleDeleteFollow(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	deviceID := strings.TrimSpace(r.URL.Query().Get("device_id"))
	clubID, err := strconv.Atoi(r.URL.Query().Get("club_id"))
	if deviceID == "" || err != nil || clubID <= 0 {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "device_id and valid club_id are required")
		return
	}
	if err := s.cfg.Repo.DeleteClubFollow(r.Context(), deviceID, clubID); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to remove club follow")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleTrackEvent(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	var raw struct {
		EventName string          `json:"event_name"`
		UserID    string          `json:"user_id"`
		DeviceID  string          `json:"device_id"`
		Platform  string          `json:"platform"`
		Payload   json.RawMessage `json:"payload"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 32<<10)).Decode(&raw); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid analytics json")
		return
	}
	if strings.TrimSpace(raw.EventName) == "" || strings.TrimSpace(raw.Platform) == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "event_name and platform are required")
		return
	}
	ev := domain.AnalyticsEventInput{
		EventName: strings.TrimSpace(raw.EventName),
		UserID:    strings.TrimSpace(raw.UserID),
		DeviceID:  strings.TrimSpace(raw.DeviceID),
		Platform:  strings.TrimSpace(raw.Platform),
		Payload:   raw.Payload,
	}
	if err := s.cfg.Repo.InsertAnalyticsEvent(r.Context(), ev); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to store event")
		return
	}
	if ev.EventName == "app_session" && ev.DeviceID != "" {
		_ = s.cfg.Repo.UpsertAppSession(r.Context(), ev.DeviceID, ev.Platform, ev.Payload)
	}
	writeJSON(w, http.StatusAccepted, map[string]bool{"accepted": true})
}

func (s *Server) handleReportCrash(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	var in domain.AppCrashInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&in); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid crash json")
		return
	}
	if strings.TrimSpace(in.ErrorType) == "" || strings.TrimSpace(in.ErrorMessage) == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "error_type and error_message are required")
		return
	}
	if err := s.cfg.Repo.InsertAppCrash(r.Context(), in); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to store crash report")
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]bool{"accepted": true})
}
