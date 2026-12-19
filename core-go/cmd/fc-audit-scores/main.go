// Command fc-audit-scores compares the stored score of every finished match of the active season with ESPN and,
// with -apply, rewrites the ones that differ. It reads and writes scores only, so it cannot notify anyone.
package main

import (
	"context"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/espn"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func main() {
	apply := flag.Bool("apply", false, "write the ESPN score for matches that differ")
	comp := flag.String("comp", "", "limit to one competition code")
	flag.Parse()
	logger := slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: slog.LevelWarn}))
	ctx, cancel := context.WithTimeout(context.Background(), 40*time.Minute)
	defer cancel()
	if err := run(ctx, *apply, *comp); err != nil {
		logger.Error("[SCORE_AUDIT_FAILED]", slog.String("err", err.Error()))
		os.Exit(1)
	}
}

func run(ctx context.Context, apply bool, comp string) error {
	repo, err := postgres.NewRepository(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return fmt.Errorf("connect: %w", err)
	}
	defer repo.Close()
	matches, err := repo.GetSeasonFinishedMatches(ctx)
	if err != nil {
		return err
	}
	stored := map[int64]domain.Match{}
	days := map[dayKey]struct{}{}
	for _, m := range matches {
		if comp != "" && m.CompetitionID != comp {
			continue
		}
		stored[m.ID] = m
		days[dayKey{m.CompetitionID, m.UTCDate.UTC().Format("2006-01-02")}] = struct{}{}
	}
	fresh := fetchDays(ctx, espn.NewClient(), days)
	diffs := compare(stored, fresh)
	printReport(len(stored), len(fresh), diffs)
	if apply && len(diffs) > 0 {
		return repo.UpsertMatches(ctx, toMatches(diffs))
	}
	return nil
}
