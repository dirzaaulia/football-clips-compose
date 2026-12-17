package daemon

import (
	"context"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type recentMatchProvider interface {
	GetRecentFinishedMatches(ctx context.Context) ([]domain.Match, error)
}

// logWeekCoverage reports how many matches of the priority weeks reached the worldwide pair target.
func logWeekCoverage(ctx context.Context, d *cycleDeps) {
	provider, ok := any(d.repo).(recentMatchProvider)
	if !ok {
		return
	}
	matches, err := provider.GetRecentFinishedMatches(ctx)
	if err != nil {
		d.logger.Warn("[WEEK_COVERAGE_WARN]", slog.String("err", err.Error()))
		return
	}
	for _, c := range domain.PriorityWeekCoverage(matches, time.Now().UTC()) {
		d.logger.Info("[WEEK_COVERAGE]",
			slog.String("week", c.Week.String()),
			slog.Int("met", c.Met),
			slog.Int("pending", c.Pending),
		)
	}
}
