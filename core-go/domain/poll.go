package domain

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"math"
	"strings"
)

// MotmCandidate represents aggregated fan Man of the Match voting per player.
type MotmCandidate struct {
	PlayerID   string  `json:"player_id"`
	PlayerName string  `json:"player_name"`
	Votes      int     `json:"votes"`
	Pct        float64 `json:"pct"`
}

// MatchPollSummary represents match outcome poll percentages and MOTM leaderboard.
type MatchPollSummary struct {
	MatchID          int64           `json:"match_id"`
	HomeVotes        int             `json:"home_votes"`
	DrawVotes        int             `json:"draw_votes"`
	AwayVotes        int             `json:"away_votes"`
	TotalVotes       int             `json:"total_votes"`
	HomePct          float64         `json:"home_pct"`
	DrawPct          float64         `json:"draw_pct"`
	AwayPct          float64         `json:"away_pct"`
	UserVote         string          `json:"user_vote,omitempty"`
	UserMotmPlayerID string          `json:"user_motm_player_id,omitempty"`
	AlreadyVoted     bool            `json:"already_voted,omitempty"`
	MotmCandidates   []MotmCandidate `json:"motm_candidates"`
}

// PollVoteInput holds a fan match-outcome vote submission.
type PollVoteInput struct {
	Choice   string `json:"choice"`
	DeviceID string `json:"device_id,omitempty"`
}

// MotmVoteInput holds a fan Man of the Match vote submission.
type MotmVoteInput struct {
	PlayerID   string `json:"player_id"`
	PlayerName string `json:"player_name"`
	DeviceID   string `json:"device_id,omitempty"`
}

// HashVoterFingerprint produces a non-reversible anonymized SHA-256 voter hash.
func HashVoterFingerprint(clientIP, deviceID string) string {
	return HashPepperedVoterFingerprint("", clientIP, deviceID)
}

// HashPepperedVoterFingerprint produces a server-peppered HMAC-SHA256 voter hash.
func HashPepperedVoterFingerprint(pepper, clientIP, deviceID string) string {
	cleanID := strings.TrimSpace(deviceID)
	cleanIP := strings.TrimSpace(clientIP)
	raw := cleanID + "|" + cleanIP
	if strings.TrimSpace(pepper) == "" {
		sum := sha256.Sum256([]byte(raw))
		return hex.EncodeToString(sum[:])
	}
	mac := hmac.New(sha256.New, []byte(pepper))
	mac.Write([]byte(raw))
	return hex.EncodeToString(mac.Sum(nil))
}

// ComputePollPercentages computes rounded percentage splits for poll totals.
func ComputePollPercentages(home, draw, away int) (total int, homePct, drawPct, awayPct float64) {
	total = home + draw + away
	if total <= 0 {
		return 0, 0, 0, 0
	}
	homePct = roundTenths(float64(home) * 100.0 / float64(total))
	drawPct = roundTenths(float64(draw) * 100.0 / float64(total))
	awayPct = roundTenths(float64(away) * 100.0 / float64(total))
	return total, homePct, drawPct, awayPct
}

// ComputeMotmPercentages populates percentage shares across all MOTM candidates.
func ComputeMotmPercentages(items []MotmCandidate) []MotmCandidate {
	out := make([]MotmCandidate, len(items))
	total := 0
	for _, it := range items {
		total += it.Votes
	}
	for i, it := range items {
		out[i] = it
		if total > 0 {
			out[i].Pct = roundTenths(float64(it.Votes) * 100.0 / float64(total))
		}
	}
	return out
}

func roundTenths(val float64) float64 {
	return math.Round(val*10.0) / 10.0
}
