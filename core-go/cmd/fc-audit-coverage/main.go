// fc-audit-coverage is a read-only report of per-competition highlight coverage for the active season.
package main

import (
	"context"
	"flag"
	"fmt"
	"log/slog"
	"os"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	out := flag.String("out", "", "Write the markdown report to this file (default stdout)")
	assert := flag.Bool("assert", false, "Exit non-zero when a linked video violates the highlight criteria")
	flag.Parse()
	if err := run(*out, *assert); err != nil {
		slog.Error("fc-audit-coverage", slog.String("err", err.Error()))
		os.Exit(1)
	}
}

func run(out string, assert bool) error {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("FC_DATABASE_DSN")
	}
	if dsn == "" {
		return fmt.Errorf("DATABASE_URL or FC_DATABASE_DSN is required")
	}
	ctx := context.Background()
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		return fmt.Errorf("connect: %w", err)
	}
	defer pool.Close()
	var season int
	if err := pool.QueryRow(ctx, `SELECT public.active_season()`).Scan(&season); err != nil {
		return fmt.Errorf("active season: %w", err)
	}
	domain.SetActiveSeason(season)
	rows, err := loadCoverageRows(ctx, pool)
	if err != nil {
		return err
	}
	report := renderReport(season, aggregate(rows))
	if out == "" {
		fmt.Print(report)
	} else if err := os.WriteFile(out, []byte(report), 0o600); err != nil {
		return fmt.Errorf("write report: %w", err)
	}
	if assert && countViolations(rows) > 0 {
		os.Exit(2)
	}
	return nil
}
