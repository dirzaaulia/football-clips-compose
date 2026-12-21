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

type highlightPushReleaser interface {
	ReleaseHighlightPush(ctx context.Context, matchID int64) error
}

type silentKey struct{}

const pushRetryDelay = 500 * time.Millisecond

// withoutPush marks work that repairs or re-checks data: it must never notify users.
func withoutPush(ctx context.Context) context.Context {
	return context.WithValue(ctx, silentKey{}, true)
}

// notifyFirstLink pushes only for a fresh match's first highlight, claimed once in the database.
// On transient FCM failure it retries once; on persistent failure it releases the claim so a
// later cycle can retry rather than silently dropping the notification.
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
	if !claimed {
		return
	}
	err = uc.dispatchNotification(ctx, match, videoID, title)
	if err == nil {
		return
	}
	if waitCtx(ctx, pushRetryDelay) {
		if retryErr := uc.dispatchNotification(ctx, match, videoID, title); retryErr == nil {
			return
		} else {
			err = retryErr
		}
	}
	uc.logger.Warn("[PUSH_DISPATCH_FAILED_RELEASED]",
		slog.Int64("match_id", match.ID),
		slog.String("video_id", videoID),
		slog.String("err", err.Error()),
	)
	if rel, ok := uc.matchRepo.(highlightPushReleaser); ok {
		relCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		if relErr := rel.ReleaseHighlightPush(relCtx, match.ID); relErr != nil {
			uc.logger.Error("[PUSH_RELEASE_FAILED]", slog.Int64("match_id", match.ID), slog.String("err", relErr.Error()))
		}
	}
}

func waitCtx(ctx context.Context, d time.Duration) bool {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return false
	case <-t.C:
		return true
	}
}
