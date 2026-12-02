package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"sync"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type pollDeviceGuard struct {
	mu          sync.Mutex
	maxPerIP    int
	seenDevices map[string]map[string]struct{}
}

func newPollDeviceGuard(maxPerIP int) *pollDeviceGuard {
	return &pollDeviceGuard{
		maxPerIP:    maxPerIP,
		seenDevices: make(map[string]map[string]struct{}),
	}
}

func (g *pollDeviceGuard) allowDevice(matchID int64, ip, devID string) bool {
	if g == nil || g.maxPerIP <= 0 {
		return true
	}
	key := strconv.FormatInt(matchID, 10) + "|" + ip
	dev := strings.TrimSpace(devID)
	if dev == "" {
		dev = "_anon"
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	if len(g.seenDevices) > 10000 {
		g.seenDevices = make(map[string]map[string]struct{})
	}
	devs, ok := g.seenDevices[key]
	if !ok {
		devs = map[string]struct{}{dev: {}}
		g.seenDevices[key] = devs
		return true
	}
	if _, exists := devs[dev]; exists {
		return true
	}
	if len(devs) >= g.maxPerIP {
		return false
	}
	devs[dev] = struct{}{}
	return true
}

func decodeLimitedJSON(w http.ResponseWriter, r *http.Request, maxBytes int64, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes)
	err := json.NewDecoder(r.Body).Decode(dst)
	if err == nil {
		return true
	}
	var maxErr *http.MaxBytesError
	if errors.As(err, &maxErr) {
		writeError(w, r, http.StatusRequestEntityTooLarge, "PAYLOAD_TOO_LARGE", "request body too large")
		return false
	}
	writeError(w, r, http.StatusBadRequest, "MALFORMED_JSON", "invalid request json")
	return false
}

func (s *Server) pollStore() ports.PollRepository {
	if s.cfg.PollRepo != nil {
		return s.cfg.PollRepo
	}
	return s.memPolls
}

func (s *Server) resolveMatchIDAndVoter(r *http.Request) (int64, string, bool) {
	matchID, err := strconv.ParseInt(strings.TrimSpace(r.PathValue("id")), 10, 64)
	if err != nil || matchID <= 0 {
		return 0, "", false
	}
	devID := strings.TrimSpace(r.Header.Get("X-Device-Id"))
	return matchID, domain.HashPepperedVoterFingerprint(s.cfg.PollPepper, clientIP(r), devID), true
}

func (s *Server) handleGetMatchPoll(w http.ResponseWriter, r *http.Request) {
	matchID, voterHash, ok := s.resolveMatchIDAndVoter(r)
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
	matchID, _, ok := s.resolveMatchIDAndVoter(r)
	if !ok {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "match id must be a positive integer")
		return
	}
	var in domain.PollVoteInput
	if !decodeLimitedJSON(w, r, 8<<10, &in) {
		return
	}
	choice := strings.ToLower(strings.TrimSpace(in.Choice))
	if choice != "home" && choice != "draw" && choice != "away" {
		writeError(w, r, http.StatusBadRequest, "INVALID_CHOICE", "choice must be home, draw, or away")
		return
	}
	ip := clientIP(r)
	devID := firstNonEmptyStr(in.DeviceID, r.Header.Get("X-Device-Id"))
	if !s.pollIPGuard.allowDevice(matchID, ip, devID) {
		writeError(w, r, http.StatusTooManyRequests, "POLL_RATE_LIMITED", "too many distinct voters from this network")
		return
	}
	voterHash := domain.HashPepperedVoterFingerprint(s.cfg.PollPepper, ip, devID)
	summary, err := s.pollStore().CastMatchPollVote(r.Context(), matchID, voterHash, choice)
	if err != nil {
		writePollError(w, r, err, "POLL_WRITE_FAILED")
		return
	}
	writePollResult(w, summary)
}

func (s *Server) handleVoteMatchMotm(w http.ResponseWriter, r *http.Request) {
	matchID, _, ok := s.resolveMatchIDAndVoter(r)
	if !ok {
		writeError(w, r, http.StatusBadRequest, "INVALID_MATCH_ID", "match id must be a positive integer")
		return
	}
	var in domain.MotmVoteInput
	if !decodeLimitedJSON(w, r, 8<<10, &in) {
		return
	}
	playerID := strings.TrimSpace(in.PlayerID)
	playerName := strings.TrimSpace(in.PlayerName)
	if playerID == "" || playerName == "" || len(playerID) > 64 || len(playerName) > 80 {
		writeError(w, r, http.StatusBadRequest, "INVALID_CANDIDATE", "valid player_id and player_name are required")
		return
	}
	ip := clientIP(r)
	devID := firstNonEmptyStr(in.DeviceID, r.Header.Get("X-Device-Id"))
	if !s.pollIPGuard.allowDevice(matchID, ip, devID) {
		writeError(w, r, http.StatusTooManyRequests, "POLL_RATE_LIMITED", "too many distinct voters from this network")
		return
	}
	voterHash := domain.HashPepperedVoterFingerprint(s.cfg.PollPepper, ip, devID)
	summary, err := s.pollStore().CastMatchMotmVote(r.Context(), matchID, voterHash, playerID, playerName)
	if err != nil {
		writePollError(w, r, err, "MOTM_WRITE_FAILED")
		return
	}
	writePollResult(w, summary)
}

func writePollError(w http.ResponseWriter, r *http.Request, err error, code string) {
	if strings.Contains(strings.ToLower(err.Error()), "not found") || strings.Contains(err.Error(), "23503") {
		writeError(w, r, http.StatusNotFound, "MATCH_NOT_FOUND", "match not found")
		return
	}
	if strings.Contains(err.Error(), "candidate cap") {
		writeError(w, r, http.StatusBadRequest, "CANDIDATE_CAP_REACHED", "motm candidate limit reached")
		return
	}
	writeError(w, r, http.StatusInternalServerError, code, "failed to record vote")
}

func writePollResult(w http.ResponseWriter, summary domain.MatchPollSummary) {
	status := http.StatusCreated
	if summary.AlreadyVoted {
		status = http.StatusOK
	}
	writeJSON(w, status, summary)
}

func firstNonEmptyStr(a, b string) string {
	if t := strings.TrimSpace(a); t != "" {
		return t
	}
	return strings.TrimSpace(b)
}
