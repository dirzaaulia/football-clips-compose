package daemon

import (
	"context"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/websub"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const (
	catalogScanWorkers     = 6
	minCatalogScanInterval = 5 * time.Hour
)

// runCatalogScan reads new uploads of every official channel into the catalog. A channel never scanned before
// is read back to the start of the season.
func runCatalogScan(ctx context.Context, d *cycleDeps) {
	if d.ytClient == nil {
		return
	}
	scanCtx, cancel := context.WithTimeout(ctx, 30*time.Minute)
	defer cancel()
	states, err := d.repo.ChannelScanStates(scanCtx)
	if err != nil {
		d.logger.Warn("[CATALOG_SCAN_WARN]", slog.String("err", err.Error()))
		return
	}
	seasonStart, err := d.repo.SeasonStart(scanCtx)
	if err != nil {
		d.logger.Warn("[CATALOG_SCAN_WARN]", slog.String("err", err.Error()))
		return
	}
	videos, skipped, failed := scanChannelsConcurrently(scanCtx, d, states, seasonStart)
	d.logger.Info("[CATALOG_SCAN_OK]", slog.Int("channels", len(states)),
		slog.Int64("videos", videos), slog.Int64("skipped", skipped), slog.Int64("failed", failed))
}

func scanChannelsConcurrently(
	scanCtx context.Context,
	d *cycleDeps,
	states map[string]time.Time,
	seasonStart time.Time,
) (int64, int64, int64) {
	var videos, failed, skipped atomic.Int64
	var wg sync.WaitGroup
	sem := make(chan struct{}, catalogScanWorkers)
	for channelID, through := range states {
		if !through.IsZero() && time.Since(through) < minCatalogScanInterval {
			skipped.Add(1)
			continue
		}
		if through.IsZero() {
			through = seasonStart
		}
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer func() { <-sem; wg.Done() }()
			n, err := scanChannel(scanCtx, d, channelID, through.Add(-time.Hour))
			if err != nil {
				failed.Add(1)
				d.logger.Debug("[CATALOG_SCAN_SKIP]", slog.String("channel_id", channelID), slog.String("err", err.Error()))
				return
			}
			videos.Add(int64(n))
		}()
	}
	wg.Wait()
	return videos.Load(), skipped.Load(), failed.Load()
}

func scanChannel(ctx context.Context, d *cycleDeps, channelID string, since time.Time) (int, error) {
	startedAt := time.Now().UTC()
	videos, err := d.ytClient.ListUploadsSince(ctx, channelID, since)
	if err != nil {
		return 0, err
	}
	if err := d.repo.SaveCatalogVideos(ctx, videos); err != nil {
		return 0, err
	}
	return len(videos), d.repo.MarkChannelScanned(ctx, channelID, startedAt)
}

// catalogPushedVideo records a WebSub upload, so matching sees it before the next playlist read.
// Rejects pushes from channels that are no longer in the active official whitelist.
func catalogPushedVideo(ctx context.Context, d *cycleDeps, n websub.Notification) {
	if d.ytClient != nil {
		if tier, ok := d.ytClient.IsOfficialChannel(n.ChannelID); !ok || tier <= 0 {
			d.logger.Debug("[WEBSUB_UNWHITELISTED_SKIP]", slog.String("channel_id", n.ChannelID), slog.String("video_id", n.VideoID))
			return
		}
	}
	published := n.Published
	if published.IsZero() {
		published = time.Now().UTC()
	}
	video := domain.VideoCandidate{VideoID: n.VideoID, ChannelID: &n.ChannelID, Title: n.Title, PublishedAt: &published}
	if err := d.repo.SaveCatalogVideos(ctx, []domain.VideoCandidate{video}); err != nil {
		d.logger.Warn("[CATALOG_SCAN_WARN]", slog.String("err", err.Error()))
	}
}

// runWebSubRenewCycle renews WebSub leases with a bounded context timeout and explicit logging.
func runWebSubRenewCycle(ctx context.Context, d *cycleDeps) {
	renewCtx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	renewed, err := renewWebSubLeases(renewCtx, d)
	if err != nil {
		d.logger.Warn("[WEBSUB_RENEW_WARN]", slog.Int("renewed", renewed), slog.String("err", err.Error()))
		return
	}
	d.logger.Info("[WEBSUB_RENEW_OK]", slog.Int("renewed", renewed))
}
