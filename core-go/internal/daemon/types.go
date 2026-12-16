package daemon

import (
	"log/slog"
	"strings"
	"sync/atomic"

	"github.com/dirzaaulia/footballclips/core-go/adapters/discord"
	"github.com/dirzaaulia/footballclips/core-go/adapters/edge"
	"github.com/dirzaaulia/footballclips/core-go/adapters/fcm"
	"github.com/dirzaaulia/footballclips/core-go/adapters/httpapi"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/websub"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

// BuildInfo carries `-ldflags` build metadata stamped by CI.
type BuildInfo struct {
	Version   string
	Commit    string
	BuildDate string
}

// ParseLogLevel resolves LOG_LEVEL env var into slog.Level.
func ParseLogLevel(raw string) slog.Level {
	switch strings.ToUpper(strings.TrimSpace(raw)) {
	case "DEBUG":
		return slog.LevelDebug
	case "WARN", "WARNING":
		return slog.LevelWarn
	case "ERROR":
		return slog.LevelError
	default:
		return slog.LevelInfo
	}
}

type cycleDeps struct {
	repo             *postgres.Repository
	ytClient         *youtube.Client
	shortsProbe      *youtube.ShortsProbe
	purge            *edge.PurgeClient
	discord          *discord.Client
	websubRenewer    *websub.Renewer
	syncUC           *usecases.SyncScoresUseCase
	hlUC             *usecases.FindHighlightUseCase
	standings        *usecases.SyncStandingsUseCase
	shortsUC         *usecases.IngestShortsUseCase
	editorial        *usecases.GenerateEditorialArticleUseCase
	tacticsUC        *usecases.GetMatchTacticsUseCase
	quotaUC          *usecases.ReconcileQuotaUseCase
	fcmData          *fcm.DataClient
	fcmClient        *fcm.Client
	logger           *slog.Logger
	lastSync         atomic.Int64
	lastFullSync     atomic.Int64
	liveMatches      atomic.Int64
	nextSyncDeadline atomic.Int64
	lastHlSuccess    atomic.Int64
	pendingHl        atomic.Int64
	lastCoverageWarn atomic.Int64
	cycleRuns        atomic.Int64
	cycleErrs        atomic.Int64
}

func (d *cycleDeps) metricsSnapshot() httpapi.CycleHealthSnapshot {
	last := d.lastSync.Load()
	var ytQuota int
	if d.ytClient != nil {
		ytQuota = d.ytClient.GetQuotaUsed()
	}
	return httpapi.CycleHealthSnapshot{
		LastSyncUnix:             last,
		NextSyncDeadlineUnix:     d.nextSyncDeadline.Load(),
		LastHighlightSuccessUnix: d.lastHlSuccess.Load(),
		PendingHighlightsCount:   d.pendingHl.Load(),
		LastSyncOK:               last > 0,
		CycleRuns:                d.cycleRuns.Load(),
		CycleErrors:              d.cycleErrs.Load(),
		YouTubeQuotaDay:          ytQuota,
	}
}
