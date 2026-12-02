package httpapi

import (
	"context"
	"sync"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type memPollRecord struct {
	home, draw, away int
	pollVoters       map[string]string
	motmVotes        map[string]int
	motmNames        map[string]string
	motmVoters       map[string]string
}

type memPollStore struct {
	mu      sync.Mutex
	matches map[int64]*memPollRecord
}

var _ ports.PollRepository = (*memPollStore)(nil)

func newMemPollStore() *memPollStore {
	return &memPollStore{matches: make(map[int64]*memPollRecord)}
}

func (m *memPollStore) ensure(matchID int64) *memPollRecord {
	rec, ok := m.matches[matchID]
	if !ok {
		rec = &memPollRecord{
			pollVoters: make(map[string]string),
			motmVotes:  make(map[string]int),
			motmNames:  make(map[string]string),
			motmVoters: make(map[string]string),
		}
		m.matches[matchID] = rec
	}
	return rec
}

func (m *memPollStore) buildSummaryLocked(matchID int64, voterHash string, alreadyVoted bool) domain.MatchPollSummary {
	rec := m.ensure(matchID)
	total, hPct, dPct, aPct := domain.ComputePollPercentages(rec.home, rec.draw, rec.away)
	cands := make([]domain.MotmCandidate, 0, len(rec.motmVotes))
	for pid, votes := range rec.motmVotes {
		cands = append(cands, domain.MotmCandidate{
			PlayerID:   pid,
			PlayerName: rec.motmNames[pid],
			Votes:      votes,
		})
	}
	return domain.MatchPollSummary{
		MatchID:          matchID,
		HomeVotes:        rec.home,
		DrawVotes:        rec.draw,
		AwayVotes:        rec.away,
		TotalVotes:       total,
		HomePct:          hPct,
		DrawPct:          dPct,
		AwayPct:          aPct,
		UserVote:         rec.pollVoters[voterHash],
		UserMotmPlayerID: rec.motmVoters[voterHash],
		AlreadyVoted:     alreadyVoted,
		MotmCandidates:   domain.ComputeMotmPercentages(cands),
	}
}

func (m *memPollStore) GetMatchPollSummary(_ context.Context, matchID int64, voterHash string) (domain.MatchPollSummary, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.buildSummaryLocked(matchID, voterHash, false), nil
}

func (m *memPollStore) CastMatchPollVote(_ context.Context, matchID int64, voterHash, choice string) (domain.MatchPollSummary, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	rec := m.ensure(matchID)
	if _, exists := rec.pollVoters[voterHash]; exists {
		return m.buildSummaryLocked(matchID, voterHash, true), nil
	}
	rec.pollVoters[voterHash] = choice
	switch choice {
	case "home":
		rec.home++
	case "draw":
		rec.draw++
	case "away":
		rec.away++
	}
	return m.buildSummaryLocked(matchID, voterHash, false), nil
}

func (m *memPollStore) CastMatchMotmVote(_ context.Context, matchID int64, voterHash, playerID, playerName string) (domain.MatchPollSummary, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	rec := m.ensure(matchID)
	if _, exists := rec.motmVoters[voterHash]; exists {
		return m.buildSummaryLocked(matchID, voterHash, true), nil
	}
	rec.motmVoters[voterHash] = playerID
	rec.motmNames[playerID] = playerName
	rec.motmVotes[playerID]++
	return m.buildSummaryLocked(matchID, voterHash, false), nil
}
