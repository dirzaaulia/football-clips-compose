package usecases

import (
	"context"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// SyncReport records operational metrics for a synchronization run.
type SyncReport struct {
	TotalIngested int   `json:"total_ingested"`
	LiveMatches   int   `json:"live_matches"`
	ParityMatches int   `json:"parity_matches"`
	DriftCount    int   `json:"drift_count"`
	DurationMs    int64 `json:"duration_ms"`
}

// SyncScoresUseCase coordinates score fetching and shadow parity verification.
type SyncScoresUseCase struct {
	scoreProvider ports.ScoreProvider
	matchRepo     ports.MatchRepository
	fcmClient     ports.FCMClient
	logger        *slog.Logger
	isShadowMode  bool
}

// NewSyncScoresUseCase instantiates the interactor with injected dependencies.
func NewSyncScoresUseCase(
	sp ports.ScoreProvider,
	repo ports.MatchRepository,
	logger *slog.Logger,
	isShadow bool,
) *SyncScoresUseCase {
	if logger == nil {
		logger = slog.Default()
	}
	return &SyncScoresUseCase{
		scoreProvider: sp,
		matchRepo:     repo,
		logger:        logger,
		isShadowMode:  isShadow,
	}
}

// WithFCM sets the FCM client for topic-based alert dispatches.
func (uc *SyncScoresUseCase) WithFCM(fcmClient ports.FCMClient) *SyncScoresUseCase {
	uc.fcmClient = fcmClient
	return uc
}

// Execute performs match synchronization across competitions for the given date window.
func (uc *SyncScoresUseCase) Execute(ctx context.Context, compCodes []string, dateFrom, dateTo string) (*SyncReport, error) {
	start := time.Now()
	matches, err := uc.scoreProvider.FetchScoreboard(ctx, compCodes, dateFrom, dateTo)
	if err != nil {
		return nil, fmt.Errorf("fetch scoreboard: %w", err)
	}

	report := &SyncReport{TotalIngested: len(matches)}
	for _, m := range matches {
		if m.IsLive() {
			report.LiveMatches++
		}
	}

	if uc.isShadowMode {
		return uc.finishShadowSync(ctx, matches, report, start), nil
	}

	prevByID := uc.loadPreviousStates(ctx)
	matches = filterPlaceholderFixtures(matches)
	matches = uc.filterRegressions(prevByID, matches)
	if err := uc.matchRepo.UpsertMatches(ctx, matches); err != nil {
		return nil, fmt.Errorf("upsert matches: %w", err)
	}
	uc.dispatchFCM(ctx, matches, prevByID)

	report.DurationMs = time.Since(start).Milliseconds()
	uc.logger.Info("[SYNC_SCORES] Successfully synchronized matches",
		slog.Int("total", report.TotalIngested),
		slog.Int("live", report.LiveMatches),
		slog.Int64("duration_ms", report.DurationMs),
	)
	return report, nil
}

func (uc *SyncScoresUseCase) finishShadowSync(
	ctx context.Context,
	matches []domain.Match,
	report *SyncReport,
	start time.Time,
) *SyncReport {
	drift, parity := uc.verifyShadowParity(ctx, matches)
	report.DriftCount = drift
	report.ParityMatches = parity
	uc.logger.Info("[SHADOW_MODE] Parity verification complete",
		slog.Int("total", len(matches)),
		slog.Int("parity", parity),
		slog.Int("drift", drift),
	)
	report.DurationMs = time.Since(start).Milliseconds()
	return report
}

func (uc *SyncScoresUseCase) loadPreviousStates(ctx context.Context) map[int64]domain.Match {
	prev := make(map[int64]domain.Match)
	now := time.Now().UTC()
	existing, err := uc.matchRepo.GetMatchesForSync(ctx, now.Add(-48*time.Hour), now.Add(48*time.Hour))
	if err != nil {
		return prev
	}
	for _, m := range existing {
		prev[m.ID] = m
	}
	return prev
}

func (uc *SyncScoresUseCase) filterRegressions(
	prevByID map[int64]domain.Match,
	incoming []domain.Match,
) []domain.Match {
	for i := range incoming {
		prev, ok := prevByID[incoming[i].ID]
		if !ok || prev.Status != "FINISHED" {
			continue
		}
		switch incoming[i].Status {
		case "IN_PLAY", "PAUSED", "TIMED", "SCHEDULED":
			uc.logger.Warn("[REGRESSION BLOCKED]",
				slog.Int64("match_id", incoming[i].ID),
				slog.String("prev_status", prev.Status),
				slog.String("blocked_status", incoming[i].Status),
			)
			incoming[i].Status = prev.Status
			incoming[i].HomeScore = prev.HomeScore
			incoming[i].AwayScore = prev.AwayScore
			incoming[i].DisplayClock = prev.DisplayClock
		}
	}
	return incoming
}

func (uc *SyncScoresUseCase) dispatchFCM(ctx context.Context, matches []domain.Match, prevByID map[int64]domain.Match) {
	if uc.fcmClient == nil || uc.isShadowMode {
		return
	}
	for _, m := range matches {
		eventType := detectMatchNotificationEvent(m, prevByID)
		if eventType == "" {
			continue
		}
		_ = uc.fcmClient.NotifyMatchEvent(ctx, m, eventType, derefTeamID(m.HomeTeamID), derefTeamID(m.AwayTeamID))
	}
}

func detectMatchNotificationEvent(m domain.Match, prevByID map[int64]domain.Match) string {
	prev, hadPrev := prevByID[m.ID]
	if m.IsLive() {
		if hadPrev && prev.Status != "IN_PLAY" && prev.Status != "PAUSED" && scoreVal(m.HomeScore)+scoreVal(m.AwayScore) == 0 {
			return "kickoff"
		}
		if hadPrev && scoreChanged(prev, m) {
			return "score"
		}
		return ""
	}
	if m.Status == "FINISHED" && hadPrev && prev.Status != "FINISHED" {
		return "fulltime"
	}
	if m.Status == "TIMED" || m.Status == "SCHEDULED" {
		untilKickoff := time.Until(m.UTCDate)
		if untilKickoff > 0 && untilKickoff <= 32*time.Minute {
			return "upcoming"
		}
	}
	return ""
}

func filterPlaceholderFixtures(matches []domain.Match) []domain.Match {
	valid := make([]domain.Match, 0, len(matches))
	for _, m := range matches {
		if !isTBDTeam(m.HomeTeamName) && !isTBDTeam(m.AwayTeamName) {
			valid = append(valid, m)
		}
	}
	return valid
}
func isTBDTeam(name string) bool {
	u := strings.ToUpper(strings.TrimSpace(name))
	return u == "TBD" || strings.HasPrefix(u, "TBD ") || strings.HasSuffix(u, " TBD")
}

func scoreChanged(prev, curr domain.Match) bool {
	return scoreVal(prev.HomeScore) != scoreVal(curr.HomeScore) || scoreVal(prev.AwayScore) != scoreVal(curr.AwayScore)
}

func scoreVal(v *int) int {
	if v == nil {
		return 0
	}
	return *v
}

func derefTeamID(v *int64) int {
	if v == nil {
		return 0
	}
	return int(*v)
}

func (uc *SyncScoresUseCase) verifyShadowParity(ctx context.Context, incoming []domain.Match) (int, int) {
	if len(incoming) == 0 {
		return 0, 0
	}
	now := time.Now().UTC()
	dbMatches, err := uc.matchRepo.GetMatchesForSync(ctx, now.Add(-48*time.Hour), now.Add(48*time.Hour))
	if err != nil {
		uc.logger.Warn("[SHADOW_MODE] Could not fetch DB matches for parity check", slog.String("err", err.Error()))
		return 0, 0
	}

	dbMap := make(map[int64]domain.Match, len(dbMatches))
	for _, m := range dbMatches {
		dbMap[m.ID] = m
	}

	driftCount, parityCount := 0, 0
	for _, in := range incoming {
		dbMatch, exists := dbMap[in.ID]
		if !exists {
			continue
		}
		if dbMatch.Status == in.Status {
			parityCount++
		} else {
			driftCount++
			uc.logger.Warn("[SHADOW_DRIFT] Status divergence detected",
				slog.Int64("match_id", in.ID),
				slog.String("db_status", dbMatch.Status),
				slog.String("espn_status", in.Status),
			)
		}
	}
	return driftCount, parityCount
}
