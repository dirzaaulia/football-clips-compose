package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
	"github.com/jackc/pgx/v5"
)

var _ ports.PollRepository = (*Repository)(nil)

// GetMatchPollSummary returns aggregated match outcome votes, MOTM leaderboard, and caller's prior vote.
func (r *Repository) GetMatchPollSummary(ctx context.Context, matchID int64, voterHash string) (domain.MatchPollSummary, error) {
	out := domain.MatchPollSummary{MatchID: matchID, MotmCandidates: []domain.MotmCandidate{}}
	if r == nil || r.pool == nil {
		return out, errors.New("postgres pool not initialized")
	}
	err := r.pool.QueryRow(ctx,
		`SELECT home_votes, draw_votes, away_votes FROM public.match_fan_polls WHERE match_id = $1`,
		matchID,
	).Scan(&out.HomeVotes, &out.DrawVotes, &out.AwayVotes)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return out, fmt.Errorf("read poll totals: %w", err)
	}
	out.TotalVotes, out.HomePct, out.DrawPct, out.AwayPct = domain.ComputePollPercentages(
		out.HomeVotes, out.DrawVotes, out.AwayVotes,
	)
	_ = r.loadVoterAndMotm(ctx, matchID, voterHash, &out)
	return out, nil
}

func (r *Repository) loadVoterAndMotm(ctx context.Context, matchID int64, voterHash string, out *domain.MatchPollSummary) error {
	if voterHash != "" {
		_ = r.pool.QueryRow(ctx,
			`SELECT vote FROM public.match_fan_poll_voters WHERE match_id = $1 AND voter_hash = $2`,
			matchID, voterHash,
		).Scan(&out.UserVote)
		_ = r.pool.QueryRow(ctx,
			`SELECT player_id FROM public.match_motm_voters WHERE match_id = $1 AND voter_hash = $2`,
			matchID, voterHash,
		).Scan(&out.UserMotmPlayerID)
	}
	rows, err := r.pool.Query(ctx,
		`SELECT player_id, player_name, votes FROM public.match_motm_votes WHERE match_id = $1 ORDER BY votes DESC, player_name ASC LIMIT 12`,
		matchID,
	)
	if err != nil {
		return err
	}
	defer rows.Close()
	var items []domain.MotmCandidate
	for rows.Next() {
		var c domain.MotmCandidate
		if scanErr := rows.Scan(&c.PlayerID, &c.PlayerName, &c.Votes); scanErr == nil {
			items = append(items, c)
		}
	}
	out.MotmCandidates = domain.ComputeMotmPercentages(items)
	return nil
}

// CastMatchPollVote records a deduplicated fan outcome vote inside a serializable transaction.
func (r *Repository) CastMatchPollVote(ctx context.Context, matchID int64, voterHash, choice string) (domain.MatchPollSummary, error) {
	if r == nil || r.pool == nil {
		return domain.MatchPollSummary{MatchID: matchID}, errors.New("postgres pool not initialized")
	}
	tx, err := r.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("begin poll tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if _, err := tx.Exec(ctx,
		`INSERT INTO public.match_fan_polls (match_id) VALUES ($1) ON CONFLICT (match_id) DO NOTHING`, matchID,
	); err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("ensure poll row: %w", err)
	}
	tag, err := tx.Exec(ctx,
		`INSERT INTO public.match_fan_poll_voters (match_id, voter_hash, vote) VALUES ($1, $2, $3) ON CONFLICT (match_id, voter_hash) DO NOTHING`,
		matchID, voterHash, choice,
	)
	if err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("insert poll voter: %w", err)
	}
	alreadyVoted := tag.RowsAffected() == 0
	if !alreadyVoted {
		if _, err := tx.Exec(ctx, `
			UPDATE public.match_fan_polls SET
				home_votes = home_votes + CASE WHEN $2 = 'home' THEN 1 ELSE 0 END,
				draw_votes = draw_votes + CASE WHEN $2 = 'draw' THEN 1 ELSE 0 END,
				away_votes = away_votes + CASE WHEN $2 = 'away' THEN 1 ELSE 0 END,
				updated_at = NOW()
			WHERE match_id = $1`, matchID, choice,
		); err != nil {
			return domain.MatchPollSummary{}, fmt.Errorf("increment poll tally: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("commit poll tx: %w", err)
	}
	summary, err := r.GetMatchPollSummary(ctx, matchID, voterHash)
	summary.AlreadyVoted = alreadyVoted
	return summary, err
}

// CastMatchMotmVote records a deduplicated fan Man of the Match vote inside a transaction.
func (r *Repository) CastMatchMotmVote(ctx context.Context, matchID int64, voterHash, playerID, playerName string) (domain.MatchPollSummary, error) {
	if r == nil || r.pool == nil {
		return domain.MatchPollSummary{MatchID: matchID}, errors.New("postgres pool not initialized")
	}
	tx, err := r.pool.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("begin motm tx: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	tag, err := tx.Exec(ctx,
		`INSERT INTO public.match_motm_voters (match_id, voter_hash, player_id) VALUES ($1, $2, $3) ON CONFLICT (match_id, voter_hash) DO NOTHING`,
		matchID, voterHash, playerID,
	)
	if err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("insert motm voter: %w", err)
	}
	alreadyVoted := tag.RowsAffected() == 0
	if !alreadyVoted {
		var candCount int
		_ = tx.QueryRow(ctx, `SELECT COUNT(*) FROM public.match_motm_votes WHERE match_id = $1`, matchID).Scan(&candCount)
		if candCount >= 40 {
			var exists bool
			_ = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM public.match_motm_votes WHERE match_id = $1 AND player_id = $2)`, matchID, playerID).Scan(&exists)
			if !exists {
				return domain.MatchPollSummary{}, fmt.Errorf("motm candidate cap reached")
			}
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO public.match_motm_votes (match_id, player_id, player_name, votes, updated_at)
			VALUES ($1, $2, $3, 1, NOW())
			ON CONFLICT (match_id, player_id) DO UPDATE SET votes = public.match_motm_votes.votes + 1, updated_at = NOW()`,
			matchID, playerID, playerName,
		); err != nil {
			return domain.MatchPollSummary{}, fmt.Errorf("upsert motm tally: %w", err)
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return domain.MatchPollSummary{}, fmt.Errorf("commit motm tx: %w", err)
	}
	summary, err := r.GetMatchPollSummary(ctx, matchID, voterHash)
	summary.AlreadyVoted = alreadyVoted
	return summary, err
}
