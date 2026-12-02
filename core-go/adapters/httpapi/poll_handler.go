package httpapi

import (
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

func (s *Server) pollStore() ports.PollRepository {
	if s.cfg.PollRepo != nil {
		return s.cfg.PollRepo
	}
	return s.memPolls
}

func resolveMatchIDAndVoter(r *http.Request) (int64, string, bool) {
	matchID, err := strconv.ParseInt(strings.TrimSpace(r.PathValue("id")), 10, 64)
	if err != nil || matchID <= 0 {
		return 0, "", false
	}
	devID := strings.TrimSpace(r.Header.Get("X-Device-Id"))
	return matchID, domain.HashVoterFingerprint(clientIP(r), devID), true
}

func (s *Server) handleGetMatchPoll(w http.ResponseWriter, r *http.Request) {
	matchID, voterHash, ok := resolveMatchIDAndVoter(r)
	if !ok {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "match id must be a positive integer")
		return
	}
	summary, err := s.pollStore().GetMatchPollSummary(r.Context(), matchID, voterHash)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "POLL_READ_FAILED", "failed to read match poll")
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, summary)
}

func (s *Server) handleVoteMatchPoll(w http.ResponseWriter, r *http.Request) {
	matchID, _, ok := resolveMatchIDAndVoter(r)
	if !ok {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "match id must be a positive integer")
		return
	}
	var in domain.PollVoteInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 8<<10)).Decode(&in); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid poll vote json")
		return
	}
	choice := strings.ToLower(strings.TrimSpace(in.Choice))
	if choice != "home" && choice != "draw" && choice != "away" {
		writeError(w, r, http.StatusBadRequest, "INVALID_CHOICE", "choice must be home, draw, or away")
		return
	}
	devID := strings.TrimSpace(in.DeviceID)
	if devID == "" {
		devID = strings.TrimSpace(r.Header.Get("X-Device-Id"))
	}
	voterHash := domain.HashVoterFingerprint(clientIP(r), devID)
	summary, err := s.pollStore().CastMatchPollVote(r.Context(), matchID, voterHash, choice)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "POLL_WRITE_FAILED", "failed to record poll vote")
		return
	}
	status := http.StatusCreated
	if summary.AlreadyVoted {
		status = http.StatusOK
	}
	writeJSON(w, status, summary)
}

func (s *Server) handleVoteMatchMotm(w http.ResponseWriter, r *http.Request) {
	matchID, _, ok := resolveMatchIDAndVoter(r)
	if !ok {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "match id must be a positive integer")
		return
	}
	var in domain.MotmVoteInput
	if err := json.NewDecoder(io.LimitReader(r.Body, 8<<10)).Decode(&in); err != nil {
		writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid motm vote json")
		return
	}
	playerID := strings.TrimSpace(in.PlayerID)
	playerName := strings.TrimSpace(in.PlayerName)
	if playerID == "" || playerName == "" || len(playerName) > 80 {
		writeError(w, r, http.StatusBadRequest, "INVALID_CANDIDATE", "player_id and player_name are required")
		return
	}
	devID := strings.TrimSpace(in.DeviceID)
	if devID == "" {
		devID = strings.TrimSpace(r.Header.Get("X-Device-Id"))
	}
	voterHash := domain.HashVoterFingerprint(clientIP(r), devID)
	summary, err := s.pollStore().CastMatchMotmVote(r.Context(), matchID, voterHash, playerID, playerName)
	if err != nil {
		writeError(w, r, http.StatusInternalServerError, "MOTM_WRITE_FAILED", "failed to record motm vote")
		return
	}
	status := http.StatusCreated
	if summary.AlreadyVoted {
		status = http.StatusOK
	}
	writeJSON(w, status, summary)
}
