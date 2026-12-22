package daemon

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/discord"
	"github.com/dirzaaulia/footballclips/core-go/adapters/fcm"
	"github.com/dirzaaulia/footballclips/core-go/adapters/httpapi"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/websub"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func initFCMClients(repo *postgres.Repository, logger *slog.Logger) (*fcm.Client, *fcm.DataClient) {
	credPath := firstNonEmpty(os.Getenv("GOOGLE_APPLICATION_CREDENTIALS"), "/home/ubuntu/jarvis/credentials/gcp-highlightdata.json")
	tp, err := fcm.NewTokenProvider(credPath)
	if err != nil {
		logger.Warn("[FCM] Running in fallback mode", slog.String("err", err.Error()))
		return fcm.NewClient(nil, repo, logger).WithDispatchLog(repo), nil
	}
	logger.Info("[FCM] Initialized topic push client", slog.String("project", tp.ProjectID()))
	var fcmData *fcm.DataClient
	if appID := os.Getenv("FCM_ANDROID_APP_ID"); appID != "" {
		fcmData = fcm.NewDataClient(tp, appID)
	}
	return fcm.NewClient(tp, repo, logger).WithDispatchLog(repo), fcmData
}

func startGatewayServer(
	ctx context.Context,
	cancelRoot context.CancelFunc,
	version string,
	isShadow bool,
	deps *cycleDeps,
	websubH http.Handler,
	discordH *discord.InteractionsHandler,
	logger *slog.Logger,
) *http.Server {
	var discHandler http.Handler
	if discordH != nil {
		discHandler = discordH
	}
	gw := httpapi.NewServer(buildGatewayConfig(version, isShadow, deps, discHandler, websubH, logger))
	port := firstNonEmpty(os.Getenv("PORT"), "8094")
	bindAddr := firstNonEmpty(os.Getenv("BIND_ADDR"), "127.0.0.1:"+port)
	srv := &http.Server{
		Addr:              bindAddr,
		Handler:           gw.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      20 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}
	serveMultiAddr(srv, bindAddr, logger, cancelRoot)
	_ = ctx
	return srv
}

func newWebSubHandler(ctx context.Context, deps *cycleDeps, hlLock, hlDirty *atomic.Bool, isShadow bool) *websub.Handler {
	pushed := &sync.Map{}
	var pushedCount atomic.Int64
	return websub.NewHandler(deps.logger, func(n websub.Notification) {
		if pushedCount.Load() > 5000 {
			pushed.Range(func(k, _ any) bool { pushed.Delete(k); return true })
			pushedCount.Store(0)
		}
		pushedCount.Add(1)
		deps.logger.Info("[WEBSUB_PUSH_TRIGGER] Instant match highlight sweep",
			slog.String("video_id", n.VideoID),
			slog.String("channel_id", n.ChannelID),
			slog.String("title", n.Title),
		)
		_ = deps.repo.RecordEvent(ctx, domain.EventRecord{
			CreatedAt: time.Now().UTC(),
			Pipeline:  "WEBSUB",
			Service:   "fc-daemon",
			Level:     "INFO",
			TraceID:   &n.VideoID,
			Message:   "WebSub push received [" + n.ChannelID + "]: '" + n.Title + "' (" + n.VideoID + ")",
		})
		catalogPushedVideo(ctx, deps, n)
		searchPushedMatch(ctx, deps, pushed, n)
		if hlLock.CompareAndSwap(false, true) {
			defer hlLock.Store(false)
			runHighlightCycle(ctx, deps)
		} else {
			hlDirty.Store(true)
		}
	}).WithSecret(os.Getenv("WEBSUB_HMAC_SECRET")).RequireSecret(!isShadow)
}

func startSingleflightTicker(
	ctx context.Context,
	wg *sync.WaitGroup,
	interval time.Duration,
	runOnBoot bool,
	fn func(),
) {
	var running atomic.Bool
	invoke := func() {
		if !running.CompareAndSwap(false, true) {
			return
		}
		defer running.Store(false)
		runSafe(nil, "ticker", fn)
	}
	wg.Add(1)
	go func() {
		defer wg.Done()
		if runOnBoot {
			invoke()
		}
		ticker := time.NewTicker(interval)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				invoke()
			}
		}
	}()
}

func startAdaptiveSyncScheduler(
	ctx context.Context,
	wg *sync.WaitGroup,
	deps *cycleDeps,
) {
	wg.Add(1)
	go func() {
		defer wg.Done()
		for {
			nextWait := 60 * time.Second
			runSafe(deps.logger, "adaptive_sync", func() { nextWait = runSyncCycle(ctx, deps, defaultTargetComps()) })
			timer := time.NewTimer(nextWait)
			select {
			case <-ctx.Done():
				timer.Stop()
				return
			case <-timer.C:
			}
		}
	}()
}

func startSchedulers(ctx context.Context, wg *sync.WaitGroup, deps *cycleDeps, hlLock, hlDirty *atomic.Bool) {
	startAdaptiveSyncScheduler(ctx, wg, deps)
	startSingleflightTicker(ctx, wg, 24*time.Hour, true, func() { runUpcomingFixturesCycle(ctx, deps, defaultTargetComps()) })
	startSingleflightTicker(ctx, wg, 2*time.Minute, true, func() {
		if hlLock.CompareAndSwap(false, true) {
			defer hlLock.Store(false)
			runHighlightCycle(ctx, deps)
			for hlDirty.Swap(false) && ctx.Err() == nil {
				runHighlightCycle(ctx, deps)
			}
		}
	})
	startSingleflightTicker(ctx, wg, 30*time.Minute, false, func() { runShortsCycle(ctx, deps) })
	startSingleflightTicker(ctx, wg, 5*time.Minute, false, func() { runQuotaSync(ctx, deps) })
	startSingleflightTicker(ctx, wg, 6*time.Hour, false, func() { runShortStatsRefresh(ctx, deps) })
	startSingleflightTicker(ctx, wg, 6*time.Hour, true, func() {
		runStandingsCycle(ctx, deps, defaultStandingsComps())
		runTelemetryPrune(ctx, deps)
	})
	startSingleflightTicker(ctx, wg, 12*time.Hour, false, func() { runEditorialCycle(ctx, deps) })
	startSingleflightTicker(ctx, wg, 30*time.Second, true, func() { runHighlightReportCycle(ctx, deps) })
	startSingleflightTicker(ctx, wg, 24*time.Hour, false, func() { runFCMDailySync(ctx, deps) })
	startSingleflightTicker(ctx, wg, 30*time.Minute, false, func() { runRecentDeadVideoHealer(ctx, deps) })
	startSingleflightTicker(ctx, wg, 24*time.Hour, false, func() { runDeadVideoHealer(ctx, deps) })
	startSingleflightTicker(ctx, wg, 24*time.Hour, false, func() { runDailyHighlightAudit(ctx, deps) })
	startSingleflightTicker(ctx, wg, 24*time.Hour, false, func() { runChannelHealth(ctx, deps) })
	startSingleflightTicker(ctx, wg, 6*time.Hour, true, func() { runCatalogScan(ctx, deps) })
	startSingleflightTicker(ctx, wg, 15*time.Minute, false, func() { refreshOfficialWhitelist(ctx, deps) })
	startSingleflightTicker(ctx, wg, 72*time.Hour, false, func() { runWebSubRenewCycle(ctx, deps) })
}

func firstNonEmpty(vals ...string) string {
	for _, v := range vals {
		if v != "" {
			return v
		}
	}
	return ""
}

func buildGatewayConfig(
	version string,
	isShadow bool,
	deps *cycleDeps,
	discHandler, websubH http.Handler,
	logger *slog.Logger,
) httpapi.Config {
	return httpapi.Config{
		Version:             version,
		ShadowMode:          isShadow,
		BootTime:            time.Now().UTC(),
		RevenueCatSecret:    os.Getenv("REVENUECAT_WEBHOOK_SECRET"),
		SessionJWTSecret:    os.Getenv("SESSION_JWT_SECRET"),
		GoogleClientID:      os.Getenv("GOOGLE_WEB_CLIENT_ID"),
		AdminToken:          os.Getenv("ADMIN_API_TOKEN"),
		AdminAllowedEmails:  parseCSVEmails(os.Getenv("ADMIN_ALLOWED_EMAILS")),
		CFAccessTeamDomain:  os.Getenv("CF_ACCESS_TEAM_DOMAIN"),
		CFAccessAudience:    os.Getenv("CF_ACCESS_AUDIENCE"),
		PollPepper:          os.Getenv("POLL_HASH_PEPPER"),
		Repo:                deps.repo,
		APIKeyRepo:          deps.repo,
		CommercialRepo:      deps.repo,
		FirstPartyClientKey: os.Getenv("FIRST_PARTY_CLIENT_KEY"),
		TaxonomyRepo:        deps.repo,
		FCMSubscriber:       deps.fcmClient,
		PollRepo:            deps.repo,
		AffiliateRepo:       deps.repo,
		TacticsUC:           deps.tacticsUC,
		Purger:              deps.purge,
		WebSubHandler:       websubH,
		RenewWebSub:         func(rctx context.Context) (int, error) { return renewWebSubLeases(rctx, deps) },
		DiscordHandler:      discHandler,
		MetricsSnapshot:     deps.metricsSnapshot,
		Logger:              logger,
	}
}

func parseCSVEmails(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if trimmed := strings.ToLower(strings.TrimSpace(p)); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}
