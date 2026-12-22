package httpapi

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var youtubeIDRx = regexp.MustCompile(`^[A-Za-z0-9_-]{6,20}$`)

var fcmSubSem = make(chan struct{}, 16)

func clampRunes(s string, max int) string {
	trimmed := strings.TrimSpace(s)
	runes := []rune(trimmed)
	if len(runes) <= max {
		return trimmed
	}
	return string(runes[:max])
}

func (s *Server) handleCreateReport(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	var in domain.HighlightReportInput
	if !decodeLimitedJSON(w, r, 32<<10, &in) {
		return
	}
	in.Reason = clampRunes(in.Reason, 120)
	in.Note = clampRunes(in.Note, 500)
	if in.MatchID <= 0 || !youtubeIDRx.MatchString(in.ReportedVideoID) || in.Reason == "" {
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
	if !decodeLimitedJSON(w, r, 16<<10, &in) {
		return
	}
	in.DeviceID = clampRunes(in.DeviceID, 128)
	in.Platform = clampRunes(in.Platform, 32)
	in.FCMToken = clampRunes(in.FCMToken, 512)
	if in.DeviceID == "" || in.ClubID <= 0 || in.Platform == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "device_id, club_id, and platform are required")
		return
	}
	if err := s.cfg.Repo.UpsertClubFollow(r.Context(), in); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to persist club follow")
		return
	}
	if in.FCMToken != "" && s.cfg.FCMSubscriber != nil {
		// Topic subscription must outlive the request, so drop its cancellation (not its values).
		baseCtx := context.WithoutCancel(r.Context())
		go func(tok string, cid int) {
			defer func() { _ = recover() }()
			select {
			case fcmSubSem <- struct{}{}:
				defer func() { <-fcmSubSem }()
			default:
				return
			}
			subCtx, cancel := context.WithTimeout(baseCtx, 5*time.Second)
			defer cancel()
			_ = s.cfg.FCMSubscriber.SubscribeTokenToTopic(subCtx, tok, fmt.Sprintf("club_%d", cid))
		}(in.FCMToken, in.ClubID)
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleDeleteFollow(w http.ResponseWriter, r *http.Request) {
	if s.cfg.Repo == nil {
		writeError(w, r, http.StatusServiceUnavailable, "DB_UNAVAILABLE", "repository unavailable")
		return
	}
	deviceID := clampRunes(r.URL.Query().Get("device_id"), 128)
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
	if !decodeLimitedJSON(w, r, 32<<10, &raw) {
		return
	}
	ev := domain.AnalyticsEventInput{
		EventName: clampRunes(raw.EventName, 80),
		UserID:    clampRunes(raw.UserID, 128),
		DeviceID:  clampRunes(raw.DeviceID, 128),
		Platform:  clampRunes(raw.Platform, 32),
		Payload:   raw.Payload,
	}
	if ev.EventName == "" || ev.Platform == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "event_name and platform are required")
		return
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
	if !decodeLimitedJSON(w, r, 64<<10, &in) {
		return
	}
	in.ErrorType = clampRunes(in.ErrorType, 120)
	in.ErrorMessage = clampRunes(in.ErrorMessage, 500)
	in.StackTrace = clampRunes(in.StackTrace, 8192)
	if in.ErrorType == "" || in.ErrorMessage == "" {
		writeError(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "error_type and error_message are required")
		return
	}
	if err := s.cfg.Repo.InsertAppCrash(r.Context(), in); err != nil {
		writeError(w, r, http.StatusInternalServerError, "DB_ERROR", "failed to store crash report")
		return
	}
	writeJSON(w, http.StatusAccepted, map[string]bool{"accepted": true})
}
