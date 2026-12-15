package main

import (
	"context"
	"flag"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	slog.SetDefault(logger)

	cfg := parseAuditFlags()

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("FC_DATABASE_DSN")
	}
	ytKey := os.Getenv("YOUTUBE_API_KEY")
	if dsn == "" || ytKey == "" {
		logger.Error("DATABASE_URL/FC_DATABASE_DSN and YOUTUBE_API_KEY are required")
		os.Exit(1)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		logger.Error("Failed to connect to PostgreSQL", slog.String("err", err.Error()))
		os.Exit(1)
	}
	defer pool.Close()

	repo, err := postgres.NewRepository(ctx, dsn)
	if err != nil {
		logger.Error("Failed to init postgres repo", slog.String("err", err.Error()))
		os.Exit(1)
	}
	defer repo.Close()

	tax := youtube.NewTaxonomyRegistry(logger)
	_ = tax.LoadFromDB(ctx, repo)

	ytClient := youtube.NewClient(ytKey, youtube.NewRSSClient(), tax)
	ytClient.SetIgnoreAgeGuard(true)
	if wl, err := repo.GetAllOfficialChannelIDs(ctx); err == nil && len(wl) > 0 {
		ytClient.SetOfficialChannels(wl)
		logger.Info("[OFFICIAL_WHITELIST_LOADED]", slog.Int("official_channels", len(wl)))
	}
	aiClient := aigw.NewClient(os.Getenv("AI_GATEWAY_URL"), os.Getenv("AI_GATEWAY_TOKEN"))

	runner := &auditRunner{
		pool:     pool,
		repo:     repo,
		ytClient: ytClient,
		aiClient: aiClient,
		ytKey:    ytKey,
		logger:   logger,
		cfg:      cfg,
	}

	if err := runner.Run(ctx); err != nil {
		logger.Error("[AUDIT_FAILED]", slog.String("err", err.Error()))
		os.Exit(1)
	}
}

func parseAuditFlags() auditConfig {
	phase := flag.String("phase", "all", "Execution phase: audit | backfill | all")
	season := flag.String("season", "all", "Season scope: all | 2026 | archive")
	quotaBudget := flag.Int("quota-budget", 30000, "Maximum YouTube API quota units for this run")
	limit := flag.Int("limit", 0, "Optional cap on matches processed in backfill phase (0 = unlimited)")
	dryRun := flag.Bool("dry-run", false, "Log actions without writing to PostgreSQL")
	force := flag.Bool("force", false, "Re-check matches already stamped with backup_audited_at or marked terminal/exhausted (spends quota)")
	backupsOnly := flag.Bool("backups-only", false, "Skip missing-primary rows and focus exclusively on complementary backups/upgrades")
	flag.Parse()
	return auditConfig{
		phase:       *phase,
		season:      *season,
		quotaBudget: *quotaBudget,
		limit:       *limit,
		dryRun:      *dryRun,
		force:       *force,
		backupsOnly: *backupsOnly,
	}
}
