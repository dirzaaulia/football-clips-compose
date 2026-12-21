package main

import (
	"context"
	"flag"
	"log/slog"
	"os"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/espn"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func main() {
	fromFlag := flag.String("from", "2026-11-11", "Start date (YYYY-MM-DD)")
	toFlag := flag.String("to", "2026-11-20", "End date (YYYY-MM-DD)")
	testHighlightsFlag := flag.Bool("highlights", true, "Execute highlight discovery on finished matches")
	maxHighlightsFlag := flag.Int("max-highlights", 100, "Maximum pending matches to discover highlights for")
	compsFlag := flag.String("comps", "", "Optional comma-separated competition IDs to ingest")
	minSeasonFlag := flag.Int("min-season", 2025, "Minimum season year to upsert into PostgreSQL")
	dryRunFlag := flag.Bool("dry-run", false, "Simulate scoreboard fetch without writing to DB")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	slog.SetDefault(logger)

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("FC_DATABASE_DSN")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()

	if *dryRunFlag || dsn == "" {
		requireFeeds(ctx, logger, dsn)
		if err := runDryRun(ctx, logger, espn.NewClient(), *fromFlag, *toFlag); err != nil {
			logger.Error("[ESPN_FETCH_ERROR] Scoreboard fetch failed", slog.String("err", err.Error()))
			os.Exit(1)
		}
		return
	}

	if err := runLiveIngest(ctx, logger, dsn, *fromFlag, *toFlag, *testHighlightsFlag, *maxHighlightsFlag, parseCompsFlag(*compsFlag), *minSeasonFlag); err != nil {
		logger.Error("[INGEST_ERROR]", slog.String("err", err.Error()))
		os.Exit(1)
	}
}

func parseCompsFlag(raw string) []string {
	var out []string
	for _, part := range strings.Split(raw, ",") {
		if id := strings.TrimSpace(part); id != "" {
			out = append(out, id)
		}
	}
	return out
}

// requireFeeds loads the competition registry for a dry run, which has no other source of ESPN feeds.
func requireFeeds(ctx context.Context, logger *slog.Logger, dsn string) {
	if dsn != "" {
		if repo, err := postgres.NewRepository(ctx, dsn); err == nil {
			repo.Close()
		}
	}
	if len(domain.Feeds()) == 0 {
		logger.Error("[DRY_RUN] competitions are read from the database; set DATABASE_URL")
		os.Exit(1)
	}
}
