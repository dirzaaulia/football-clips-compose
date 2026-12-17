package usecases

import (
	"context"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type highlightPushClaimer interface {
	ClaimHighlightPush(ctx context.Context, matchID int64) (bool, error)
}

type silentKey struct{}

// withoutPush marks work that repairs or re-checks data: it must never notify users.
func withoutPush(ctx context.Context) context.Context {
	return context.WithValue(ctx, silentKey{}, true)
}

// notifyFirstLink pushes only for a fresh match's first highlight, claimed once in the database. It fails
// closed: without a successful claim nothing is sent.
func (uc *FindHighlightUseCase) notifyFirstLink(ctx context.Context, match domain.Match, videoID, title string) {
	if silent, _ := ctx.Value(silentKey{}).(bool); silent {
		return
	}
	if match.HighlightVideoID != nil && *match.HighlightVideoID != "" {
		return
	}
	claimer, ok := uc.matchRepo.(highlightPushClaimer)
	if !ok || !domain.IsHighlightPushFresh(match, time.Now().UTC()) {
		return
	}
	claimed, err := claimer.ClaimHighlightPush(ctx, match.ID)
	if err != nil {
		uc.logger.Warn("[PUSH_CLAIM_FAILED]", slog.Int64("match_id", match.ID), slog.String("err", err.Error()))
		return
	}
	if claimed {
		uc.dispatchNotification(ctx, match, videoID, title)
	}
}
