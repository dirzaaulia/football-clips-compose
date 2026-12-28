package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/internal/daemon"
	"github.com/jackc/pgx/v5/pgxpool"
)

func initAuditYouTubeClient(ctx context.Context, repo *postgres.Repository, ytKey string, logger *slog.Logger) *youtube.Client {
	tax := youtube.NewTaxonomyRegistry(logger)
	_ = tax.LoadFromDB(ctx, repo)
	ytClient := daemon.ReconcileQuotaOnce(
		ctx,
		youtube.NewClient(ytKey, youtube.NewRSSClient(), tax).
			WithQuotaStore(repo).
			WithShortsProbe(youtube.NewShortsProbe()).
			RequireOfficialWhitelist(true),
		repo,
		logger,
	)
	ytClient.SetIgnoreAgeGuard(true)
	wl, err := repo.GetAllOfficialChannelIDs(ctx)
	if err != nil || len(wl) == 0 {
		logger.Error("[OFFICIAL_WHITELIST_UNAVAILABLE]", slog.Any("err", err))
		os.Exit(1)
	}
	ytClient.SetOfficialChannels(wl)
	logger.Info("[OFFICIAL_WHITELIST_LOADED]", slog.Int("official_channels", len(wl)))
	return ytClient
}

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
	ytClient := initAuditYouTubeClient(ctx, repo, ytKey, logger)
	aiClient := aigw.NewClient(os.Getenv("AI_GATEWAY_URL"), os.Getenv("AI_GATEWAY_TOKEN"))
	runner := &auditRunner{pool: pool, repo: repo, ytClient: ytClient, aiClient: aiClient, ytKey: ytKey, logger: logger, cfg: cfg}
	if err := runner.Run(ctx); err != nil {
		logger.Error("[AUDIT_FAILED]", slog.String("err", err.Error()))
		os.Exit(1)
	}
}
