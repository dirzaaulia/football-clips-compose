package daemon

import (
	"context"
	"log/slog"
	"os"
	"sync"
	"sync/atomic"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/discord"
	"github.com/dirzaaulia/footballclips/core-go/adapters/edge"
	"github.com/dirzaaulia/footballclips/core-go/adapters/espn"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/websub"
	"github.com/dirzaaulia/footballclips/core-go/adapters/wikidata"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

// Run boots all daemon services, decoupled schedulers, and HTTP API Gateway until ctx cancels.
func Run(ctx context.Context, build BuildInfo, logger *slog.Logger) int {
	dsn := firstNonEmpty(os.Getenv("DATABASE_URL"), os.Getenv("FC_DATABASE_DSN"))
	if dsn == "" {
		logger.Error("DATABASE_URL or FC_DATABASE_DSN environment variable is required")
		return 1
	}
	repo, err := postgres.NewRepository(ctx, dsn)
	if err != nil {
		logger.Error("Failed to initialize postgres repository", slog.String("err", err.Error()))
		return 1
	}
	defer repo.Close()

	isShadow := os.Getenv("SHADOW_MODE") != "false"
	logger.Info("[FC_DAEMON] Starting micro-daemon",
		slog.Bool("shadow_mode", isShadow),
		slog.String("version", build.Version),
		slog.String("commit", build.Commit),
	)

	runCtx, cancelRun := context.WithCancel(ctx)
	defer cancelRun()

	var hlLock, hlDirty atomic.Bool
	var wg sync.WaitGroup
	deps, websubH, discordH := wireDependencies(runCtx, &wg, repo, isShadow, logger, &hlLock, &hlDirty)
	defer websubH.Close()
	if discordH != nil {
		defer discordH.Wait()
	}

	srv := startGatewayServer(runCtx, cancelRun, build.Version, isShadow, deps, websubH, discordH, logger)
	stopNotify := startSystemdNotify(runCtx, logger)
	defer stopNotify()

	// Sync YouTube quota from Cloud Monitoring BEFORE launching background YouTube schedulers.
	runSafe(logger, "boot_quota_sync", func() { runQuotaSync(runCtx, deps) })
	startSchedulers(runCtx, &wg, deps, &hlLock, &hlDirty)

	<-runCtx.Done()
	logger.Info("[FC_DAEMON] Shutting down gracefully...")
	shutCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutCtx)
	wg.Wait()
	return 0
}

// newYouTubeClient builds the quota-tracked YouTube client with the channel
// taxonomy (auto-refreshed) and the official-channel whitelist preloaded.
func newYouTubeClient(
	ctx context.Context,
	wg *sync.WaitGroup,
	repo *postgres.Repository,
	rssClient *youtube.RSSClient,
	logger *slog.Logger,
) *youtube.Client {
	taxonomy := youtube.NewTaxonomyRegistry(logger)
	if err := taxonomy.LoadFromDB(ctx, repo); err != nil {
		logger.Warn("[TAXONOMY] DB load failed, running on fallback seed", slog.String("err", err.Error()))
	}
	taxonomy.StartAutoRefreshWithWait(ctx, wg, repo, 15*time.Minute)

	ytClient := youtube.NewClient(os.Getenv("YOUTUBE_API_KEY"), rssClient, taxonomy).
		WithQuotaStore(repo).
		WithShortsProbe(youtube.NewShortsProbe()).
		RequireOfficialWhitelist(true)
	if wl, err := repo.GetAllOfficialChannelIDs(ctx); err == nil && len(wl) > 0 {
		ytClient.SetOfficialChannels(wl)
		logger.Info("[OFFICIAL_WHITELIST_LOADED]", slog.Int("official_channels", len(wl)))
	}
	return ytClient
}

func wireDependencies(
	ctx context.Context,
	wg *sync.WaitGroup,
	repo *postgres.Repository,
	isShadow bool,
	logger *slog.Logger,
	hlLock, hlDirty *atomic.Bool,
) (*cycleDeps, *websub.Handler, *discord.InteractionsHandler) {
	fcmClient, fcmData := initFCMClients(repo, logger)
	espnClient := espn.NewClient()
	rssClient := youtube.NewRSSClient()
	ytClient := newYouTubeClient(ctx, wg, repo, rssClient, logger)
	shortsProbe := youtube.NewShortsProbe()
	aiClient := aigw.NewClient(os.Getenv("AI_GATEWAY_URL"), os.Getenv("AI_GATEWAY_TOKEN"))
	tacticsAI := aigw.NewClient(os.Getenv("AI_GATEWAY_URL"), os.Getenv("AI_GATEWAY_TOKEN"))
	editorialAI := aigw.NewClient(os.Getenv("AI_GATEWAY_URL"), os.Getenv("AI_GATEWAY_TOKEN"))
	purgeClient := edge.NewPurgeClient(os.Getenv("EDGE_PURGE_URL"))
	discordClient := discord.NewClient(os.Getenv("DISCORD_BOT_TOKEN"), os.Getenv("DISCORD_CHANNEL_ID"))
	websubRenewer := websub.NewRenewer(os.Getenv("WEBSUB_CALLBACK_URL"), os.Getenv("WEBSUB_HMAC_SECRET"))

	deps := &cycleDeps{
		repo:          repo,
		ytClient:      ytClient,
		shortsProbe:   shortsProbe,
		purge:         purgeClient,
		discord:       discordClient,
		websubRenewer: websubRenewer,
		syncUC:        usecases.NewSyncScoresUseCase(espnClient, repo, logger, isShadow).WithFCM(fcmClient),
		hlUC:          usecases.NewFindHighlightUseCase(ytClient, aiClient, repo, logger, isShadow).WithFCM(fcmClient).WithEmbedProbe(shortsProbe).WithVerifier(NewVerifier(), repo),
		standings:     usecases.NewSyncStandingsUseCase(espnClient, repo, logger),
		shortsUC:      usecases.NewIngestShortsUseCase(rssClient, repo, logger).WithProbe(shortsProbe).WithEnricher(ytClient),
		editorial:     usecases.NewGenerateEditorialArticleUseCase(repo, editorialAI, logger).WithTacticsProvider(espnClient),
		tacticsUC:     usecases.NewGetMatchTacticsUseCase(repo, espnClient, tacticsAI, logger).WithVenueEnricher(wikidata.NewVenueClient()),
		quotaUC:       newQuotaReconciler(ytClient, repo, logger),
		fcmData:       fcmData, fcmClient: fcmClient,
		logger: logger,
	}

	websubH := newWebSubHandler(ctx, deps, hlLock, hlDirty, isShadow)
	discordH := discord.NewInteractionsHandler(os.Getenv("DISCORD_PUBLIC_KEY"), discordClient, repo, deps.hlUC, purgeClient, logger).
		WithRootContext(ctx)
	return deps, websubH, discordH
}
