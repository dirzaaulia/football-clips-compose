package usecases

import (
	"context"
	"log/slog"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ReconcileStaleMatches queries authoritative match summaries for stale non-terminal fixtures and persists updates.
func (uc *SyncScoresUseCase) ReconcileStaleMatches(ctx context.Context, stale []domain.Match) int {
	if len(stale) == 0 || uc.scoreProvider == nil || uc.matchRepo == nil {
		return 0
	}
	prevByID := make(map[int64]domain.Match, len(stale))
	updated := make([]domain.Match, 0, len(stale))
	for _, m := range stale {
		prevByID[m.ID] = m
		summary, err := uc.scoreProvider.FetchMatchSummary(ctx, m.ID, m.CompetitionID)
		if err != nil || summary == nil || summary.Status == "" {
			continue
		}
		if !hasSummaryUpdate(m, summary) {
			continue
		}
		reconciled := applySummaryToMatch(m, summary)
		updated = append(updated, reconciled)
	}
	if len(updated) == 0 {
		return 0
	}
	updated = uc.filterRegressions(prevByID, updated)
	if err := uc.matchRepo.UpsertMatches(ctx, updated); err != nil {
		uc.logger.Warn("[RECONCILE_STALE_WARN]", slog.String("err", err.Error()))
		return 0
	}
	uc.dispatchFCM(ctx, updated, prevByID)
	uc.logger.Info("[RECONCILE_STALE_OK]", slog.Int("updated", len(updated)))
	return len(updated)
}

func hasSummaryUpdate(m domain.Match, s *domain.MatchSummary) bool {
	if s.Status != m.Status {
		return true
	}
	if s.DisplayClock != "" && (m.DisplayClock == nil || *m.DisplayClock != s.DisplayClock) {
		return true
	}
	return (s.HomeScore != nil && scoreVal(m.HomeScore) != *s.HomeScore) ||
		(s.AwayScore != nil && scoreVal(m.AwayScore) != *s.AwayScore)
}

func applySummaryToMatch(m domain.Match, s *domain.MatchSummary) domain.Match {
	m.Status = s.Status
	if s.DisplayClock != "" {
		clock := s.DisplayClock
		m.DisplayClock = &clock
	}
	if s.HomeScore != nil {
		m.HomeScore = s.HomeScore
	}
	if s.AwayScore != nil {
		m.AwayScore = s.AwayScore
	}
	if s.HomePenalties != nil {
		m.HomePenalties = s.HomePenalties
	}
	if s.AwayPenalties != nil {
		m.AwayPenalties = s.AwayPenalties
	}
	m.UpdatedAt = time.Now().UTC()
	return m
}
