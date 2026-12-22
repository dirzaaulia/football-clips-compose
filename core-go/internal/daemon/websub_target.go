package daemon

import (
	"context"
	"errors"
	"log/slog"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/websub"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// searchPushedMatch processes the match named in a pushed upload right away, ignoring the cooldown.
// Each video triggers at most once, so repeated hub deliveries cost nothing.
func searchPushedMatch(ctx context.Context, d *cycleDeps, seen *sync.Map, n websub.Notification) {
	provider, ok := any(d.repo).(recentMatchProvider)
	if !ok || d.hlUC == nil {
		return
	}
	if _, done := seen.LoadOrStore(n.VideoID, true); done {
		return
	}
	matches, err := provider.GetRecentFinishedMatches(ctx)
	if err != nil {
		d.logger.Warn("[WEBSUB_TARGET_WARN]", slog.String("err", err.Error()))
		return
	}
	for _, m := range domain.WebSubTargets(matches, n.Title, time.Now().UTC()) {
		m.LastYouTubeCheck = nil
		matchCtx, cancel := context.WithTimeout(ctx, 45*time.Second)
		trace, err := d.hlUC.Execute(matchCtx, m)
		cancel()
		if err != nil {
			if errors.Is(err, domain.ErrQuotaExhausted) {
				d.logger.Info("[WEBSUB_TARGET_DEFERRED]", slog.Int64("match_id", m.ID),
					slog.String("video_id", n.VideoID), slog.String("reason", "QUOTA_EXHAUSTED"))
				break
			}
			d.logger.Warn("[WEBSUB_TARGET_WARN]", slog.Int64("match_id", m.ID), slog.String("err", err.Error()))
			continue
		}
		d.logger.Info("[WEBSUB_TARGET]", slog.Int64("match_id", m.ID), slog.String("video_id", n.VideoID),
			slog.String("outcome", trace.Outcome))
		if trace.Outcome == "LINKED" && d.purge != nil {
			d.purge.PurgeMatchesCache(ctx)
		}
	}
}
