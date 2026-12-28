package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/espn"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/internal/daemon"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

var defaultIntlComps = []string{"UNL", "WCQ_CONMEBOL", "WCQ_AFC", "WCQ_UEFA", "CNL", "WCQ_CONCACAF", "WCQ_CAF", "FRI"}

func runDryRun(ctx context.Context, logger *slog.Logger, espnClient *espn.Client, fromDate, toDate string) error {
	logger.Info("[DRY_RUN_MODE] Running match ingestion simulation directly from ESPN API",
		slog.String("from", fromDate),
		slog.String("to", toDate),
		slog.Int("competitions", len(defaultIntlComps)),
	)
	matches, err := espnClient.FetchScoreboard(ctx, defaultIntlComps, fromDate, toDate)
	if err != nil {
		return err
	}
	logger.Info("[ESPN_FETCH_SUCCESS]", slog.Int("total_matches_found", len(matches)))

	var finished []domain.Match
	for i, m := range matches {
		if m.IsFinished() {
			finished = append(finished, m)
		}
		if i < 15 || m.IsFinished() {
			logger.Info("[MATCH_DETAIL]",
				slog.Int64("id", m.ID),
				slog.String("competition", m.CompetitionID),
				slog.String("home", m.HomeTeamName),
				slog.String("away", m.AwayTeamName),
				slog.String("status", m.Status),
				slog.String("utc_date", m.UTCDate.Format(time.RFC3339)),
			)
		}
	}
	logger.Info("[SUMMARY]", slog.Int("total", len(matches)), slog.Int("finished", len(finished)))
	return nil
}

func runLiveIngest(ctx context.Context, logger *slog.Logger, dsn, fromDate, toDate string, testHighlights bool, maxHighlights int, onlyComps []string, minSeason int) error {
	repo, err := postgres.NewRepository(ctx, dsn)
	if err != nil {
		return fmt.Errorf("connect postgres: %w", err)
	}
	defer repo.Close()

	comps := onlyComps
	if len(comps) == 0 {
		var compErr error
		comps, compErr = repo.GetActiveCompetitionIDs(ctx)
		if compErr != nil || len(comps) == 0 {
			logger.Warn("Failed to resolve dynamic competitions, using international default", slog.Any("err", compErr))
			comps = defaultIntlComps
		}
	}

	syncUC := usecases.NewSyncScoresUseCase(espn.NewClient(), repo, logger, false).WithMinSeason(minSeason)
	logger.Info("[INGEST_START] Syncing matches for window",
		slog.String("from", fromDate), slog.String("to", toDate), slog.Int("competitions", len(comps)), slog.Int("min_season", minSeason),
	)

	report, err := syncUC.Execute(ctx, comps, fromDate, toDate)
	if err != nil {
		return fmt.Errorf("sync matches: %w", err)
	}
	logger.Info("[INGEST_COMPLETE]",
		slog.Int("total_ingested", report.TotalIngested),
		slog.Int("live_matches", report.LiveMatches),
		slog.Int64("duration_ms", report.DurationMs),
	)

	if testHighlights {
		runHighlightSweep(ctx, logger, repo, maxHighlights)
	}
	return nil
}

func buildHighlightUseCase(ctx context.Context, logger *slog.Logger, repo *postgres.Repository) *usecases.FindHighlightUseCase {
	taxonomyRegistry := youtube.NewTaxonomyRegistry(logger)
	if err := taxonomyRegistry.LoadFromDB(ctx, repo); err != nil {
		logger.Warn("[TAXONOMY] DB taxonomy load failed", slog.String("err", err.Error()))
	}
	ytClient := youtube.NewClient(os.Getenv("YOUTUBE_API_KEY"), youtube.NewRSSClient(), taxonomyRegistry).
		WithShortsProbe(youtube.NewShortsProbe()).
		RequireOfficialWhitelist(true)
	wl, err := repo.GetAllOfficialChannelIDs(ctx)
	if err != nil || len(wl) == 0 {
		logger.Error("[OFFICIAL_WHITELIST_UNAVAILABLE]", slog.Any("err", err))
		return nil
	}
	ytClient.SetOfficialChannels(wl)
	aiURL := os.Getenv("AI_GATEWAY_URL")
	if aiURL == "" {
		aiURL = "http://footballclips-oracle:8080"
	}
	aiClient := aigw.NewClient(aiURL, os.Getenv("AI_GATEWAY_TOKEN"))
	return usecases.NewFindHighlightUseCase(ytClient, aiClient, repo, logger, false).WithVerifier(daemon.NewVerifier(), repo)
}

func runHighlightSweep(ctx context.Context, logger *slog.Logger, repo *postgres.Repository, maxHighlights int) {
	hlUC := buildHighlightUseCase(ctx, logger, repo)
	if hlUC == nil {
		return
	}
	logger.Info("[HIGHLIGHT_PIPELINE_START] Discovering highlights for finished matches...", slog.Int("limit", maxHighlights))
	pending, err := repo.GetPendingHighlights(ctx, maxHighlights)
	if err != nil {
		logger.Error("[HIGHLIGHT_ERROR] Failed to query pending matches", slog.String("err", err.Error()))
		return
	}
	logger.Info("[HIGHLIGHT_CANDIDATES_FOUND]", slog.Int("count", len(pending)))
	for i, m := range pending {
		matchCtx, matchCancel := context.WithTimeout(ctx, 45*time.Second)
		trace, err := hlUC.Execute(matchCtx, m)
		matchCancel()
		if err != nil {
			logger.Warn("[HIGHLIGHT_EVAL_ERROR]", slog.Int64("match_id", m.ID), slog.String("err", err.Error()))
			continue
		}
		if trace == nil {
			continue
		}
		linkedVideo := ""
		if trace.LinkedVideoID != nil {
			linkedVideo = *trace.LinkedVideoID
		}
		logger.Info("[HIGHLIGHT_TRACE]",
			slog.Int("index", i+1), slog.Int64("match_id", m.ID), slog.String("competition", m.CompetitionID),
			slog.String("match", fmt.Sprintf("%s vs %s", m.HomeTeamName, m.AwayTeamName)),
			slog.String("outcome", trace.Outcome), slog.String("video_id", linkedVideo),
			slog.Float64("worldwide_percent", trace.GlobalWatchabilityPct),
		)
	}
}
