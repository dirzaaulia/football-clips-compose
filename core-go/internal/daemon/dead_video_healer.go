package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
)

func refreshOfficialWhitelist(ctx context.Context, d *cycleDeps) {
	wlCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	if err := d.repo.ReloadRegistry(wlCtx); err != nil {
		d.logger.Warn("[REGISTRY_WARN]", slog.String("err", err.Error()))
	}
	wl, err := d.repo.GetAllOfficialChannelIDs(wlCtx)
	if err != nil {
		d.logger.Warn("[OFFICIAL_WHITELIST_WARN] Failed to load official channels", slog.String("err", err.Error()))
		return
	}
	if len(wl) > 0 {
		d.ytClient.SetOfficialChannels(wl)
		d.logger.Info("[OFFICIAL_WHITELIST_LOADED]", slog.Int("official_channels", len(wl)))
	}
}

func runDeadVideoHealer(ctx context.Context, d *cycleDeps) {
	runDeadVideoHealerRows(ctx, d, "full", func(healCtx context.Context) ([]postgres.LinkedVideoRow, error) {
		return d.repo.GetActiveLinkedVideos(healCtx)
	})
}

func runRecentDeadVideoHealer(ctx context.Context, d *cycleDeps) {
	runDeadVideoHealerRows(ctx, d, "recent_72h", func(healCtx context.Context) ([]postgres.LinkedVideoRow, error) {
		return d.repo.GetRecentLinkedVideos(healCtx, time.Now().UTC().Add(-72*time.Hour))
	})
}

func runDeadVideoHealerRows(
	ctx context.Context,
	d *cycleDeps,
	scope string,
	load func(context.Context) ([]postgres.LinkedVideoRow, error),
) {
	apiKey := os.Getenv("YOUTUBE_API_KEY")
	if apiKey == "" {
		return
	}
	healCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()

	rows, err := load(healCtx)
	if err != nil || len(rows) == 0 {
		return
	}

	allIDs := uniqueLinkedVideoIDs(rows)

	alive, calls, err := fetchAliveVideoIDs(healCtx, apiKey, allIDs)
	if calls > 0 && d.ytClient != nil {
		d.ytClient.RecordExternalQuota(calls)
	}
	if err != nil {
		d.logger.Warn("[DEAD_VIDEO_HEALER_WARN]", slog.String("scope", scope), slog.String("err", err.Error()))
		return
	}

	applyVideoStates(healCtx, d, rows, alive, slog.String("scope", scope), slog.Int("videos_checked", len(allIDs)), slog.Int("quota_units", calls))
}

// applyVideoStates repairs linked matches from what YouTube reports now: dead videos are cleared, orphan backups
// promoted and new restrictions stored.
func applyVideoStates(
	ctx context.Context,
	d *cycleDeps,
	rows []postgres.LinkedVideoRow,
	alive map[string]videoState,
	scanned ...any,
) {
	healedPrimary, healedBackup := clearDeadVideos(ctx, d, rows, alive)
	promoted, err := d.repo.PromoteOrphanBackups(ctx)
	if err != nil {
		d.logger.Warn("[DEAD_VIDEO_HEALER_WARN]", slog.String("err", err.Error()))
	}
	restricted := refreshRestrictions(ctx, d, alive)
	if (healedPrimary > 0 || healedBackup > 0 || promoted > 0 || restricted > 0) && d.purge != nil {
		d.purge.PurgeMatchesCache(ctx)
	}
	d.logger.Info("[DEAD_VIDEO_HEALER_OK]", append(scanned,
		slog.Int("healed_primary", healedPrimary),
		slog.Int("healed_backup", healedBackup),
		slog.Int64("promoted_backup", promoted),
		slog.Int64("region_updated", restricted),
	)...)
}

// uniqueLinkedVideoIDs returns primary and backup IDs, de-duplicated, in row order.
func uniqueLinkedVideoIDs(rows []postgres.LinkedVideoRow) []string {
	seen := make(map[string]struct{}, len(rows)*2)
	var ids []string
	for _, r := range rows {
		for _, id := range []string{r.PrimaryVideoID, r.BackupVideoID} {
			if id == "" {
				continue
			}
			if _, ok := seen[id]; !ok {
				seen[id] = struct{}{}
				ids = append(ids, id)
			}
		}
	}
	return ids
}

// clearDeadVideos unlinks videos the API no longer returns and counts the heals.
func clearDeadVideos(ctx context.Context, d *cycleDeps, rows []postgres.LinkedVideoRow, alive map[string]videoState) (healedPrimary, healedBackup int) {
	for _, r := range rows {
		_, liveP := alive[r.PrimaryVideoID]
		_, liveB := alive[r.BackupVideoID]
		deadP := r.PrimaryVideoID != "" && !liveP
		deadB := r.BackupVideoID != "" && !liveB
		if !deadP && !deadB {
			continue
		}
		if err := d.repo.ClearDeadMatchVideos(ctx, r.MatchID, deadP, deadB); err == nil {
			if deadP {
				healedPrimary++
			}
			if deadB {
				healedBackup++
			}
		}
	}
	return healedPrimary, healedBackup
}

func fetchAliveVideoIDs(ctx context.Context, apiKey string, ids []string) (map[string]videoState, int, error) {
	client := &http.Client{Timeout: 15 * time.Second}
	alive := make(map[string]videoState, len(ids))
	calls := 0
	for start := 0; start < len(ids); start += 50 {
		end := min(start+50, len(ids))
		found, called, err := fetchAliveBatch(ctx, client, apiKey, ids[start:end])
		if called {
			calls++
		}
		if err != nil {
			return alive, calls, err
		}
		for id, state := range found {
			alive[id] = state
		}
	}
	return alive, calls, nil
}

// fetchAliveBatch calls videos.list (1 quota unit) for up to 50 IDs and returns the state of those still
// available. called reports whether a request reached the API.
func fetchAliveBatch(ctx context.Context, client *http.Client, apiKey string, batch []string) (found map[string]videoState, called bool, err error) {
	q := url.Values{"part": {"contentDetails,status"}, "id": {strings.Join(batch, ",")}, "key": {apiKey}}
	u := "https://www.googleapis.com/youtube/v3/videos?" + q.Encode()
	// Fixed Google host; only escaped query values vary, so this cannot be redirected.
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil) //nolint:gosec // G704: fixed host
	if err != nil {
		return nil, false, err
	}
	resp, err := client.Do(req) //nolint:gosec // G704: fixed host (see above)
	if err != nil {
		return nil, false, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil, true, fmt.Errorf("videos.list status %d", resp.StatusCode)
	}
	found, err = decodeVideoStates(resp.Body)
	return found, true, err
}

func decodeVideoStates(body io.Reader) (map[string]videoState, error) {
	var payload struct {
		Items []struct {
			ID             string `json:"id"`
			ContentDetails struct {
				RegionRestriction struct {
					Allowed []string `json:"allowed"`
					Blocked []string `json:"blocked"`
				} `json:"regionRestriction"`
			} `json:"contentDetails"`
			Status struct {
				Embeddable    bool   `json:"embeddable"`
				PrivacyStatus string `json:"privacyStatus"`
				UploadStatus  string `json:"uploadStatus"`
			} `json:"status"`
		} `json:"items"`
	}
	if err := json.NewDecoder(body).Decode(&payload); err != nil {
		return nil, err
	}
	out := make(map[string]videoState, len(payload.Items))
	for _, it := range payload.Items {
		if (it.Status.PrivacyStatus != "" && it.Status.PrivacyStatus != "public") ||
			(it.Status.UploadStatus != "" && it.Status.UploadStatus != "processed") {
			continue
		}
		rr := it.ContentDetails.RegionRestriction
		out[it.ID] = videoState{Allowed: rr.Allowed, Blocked: rr.Blocked, Embeddable: it.Status.Embeddable}
	}
	return out, nil
}
