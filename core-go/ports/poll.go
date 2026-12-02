package ports

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// PollRepository defines persistent operations for match outcome polls and MOTM voting.
type PollRepository interface {
	GetMatchPollSummary(ctx context.Context, matchID int64, voterHash string) (domain.MatchPollSummary, error)
	CastMatchPollVote(ctx context.Context, matchID int64, voterHash, choice string) (domain.MatchPollSummary, error)
	CastMatchMotmVote(ctx context.Context, matchID int64, voterHash, playerID, playerName string) (domain.MatchPollSummary, error)
}
