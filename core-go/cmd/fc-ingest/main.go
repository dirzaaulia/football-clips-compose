package main

import (
	"context"
	"flag"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/espn"
)

func main() {
	fromFlag := flag.String("from", "2026-11-11", "Start date (YYYY-MM-DD)")
	toFlag := flag.String("to", "2026-11-20", "End date (YYYY-MM-DD)")
	testHighlightsFlag := flag.Bool("highlights", true, "Execute highlight discovery on finished matches")
	maxHighlightsFlag := flag.Int("max-highlights", 100, "Maximum pending matches to discover highlights for")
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
		if err := runDryRun(ctx, logger, espn.NewClient(), *fromFlag, *toFlag); err != nil {
			logger.Error("[ESPN_FETCH_ERROR] Scoreboard fetch failed", slog.String("err", err.Error()))
			os.Exit(1)
		}
		return
	}

	if err := runLiveIngest(ctx, logger, dsn, *fromFlag, *toFlag, *testHighlightsFlag, *maxHighlightsFlag); err != nil {
		logger.Error("[INGEST_ERROR]", slog.String("err", err.Error()))
		os.Exit(1)
	}
}
