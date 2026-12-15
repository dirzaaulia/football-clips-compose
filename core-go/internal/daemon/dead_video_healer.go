package daemon

import (
	"context"
	"encoding/json"
	"fmt"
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
	apiKey := os.Getenv("YOUTUBE_API_KEY")
	if apiKey == "" {
		return
	}
	healCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()

	rows, err := d.repo.GetActiveLinkedVideos(healCtx)
	if err != nil || len(rows) == 0 {
		return
	}

	allIDs := uniqueLinkedVideoIDs(rows)

	alive, calls, err := fetchAliveVideoIDs(healCtx, apiKey, allIDs)
	if calls > 0 && d.ytClient != nil {
		d.ytClient.RecordExternalQuota(calls)
	}
	if err != nil {
		d.logger.Warn("[DEAD_VIDEO_HEALER_WARN]", slog.String("err", err.Error()))
		return
	}

	healedPrimary, healedBackup := clearDeadVideos(healCtx, d, rows, alive)
	if (healedPrimary > 0 || healedBackup > 0) && d.purge != nil {
		d.purge.PurgeMatchesCache(healCtx)
	}

	d.logger.Info("[DEAD_VIDEO_HEALER_OK]",
		slog.Int("videos_checked", len(allIDs)),
		slog.Int("quota_units", calls),
		slog.Int("healed_primary", healedPrimary),
		slog.Int("healed_backup", healedBackup),
	)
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
func clearDeadVideos(ctx context.Context, d *cycleDeps, rows []postgres.LinkedVideoRow, alive map[string]bool) (healedPrimary, healedBackup int) {
	for _, r := range rows {
		deadP := r.PrimaryVideoID != "" && !alive[r.PrimaryVideoID]
		deadB := r.BackupVideoID != "" && !alive[r.BackupVideoID]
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

func fetchAliveVideoIDs(ctx context.Context, apiKey string, ids []string) (map[string]bool, int, error) {
	client := &http.Client{Timeout: 15 * time.Second}
	alive := make(map[string]bool, len(ids))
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
		for _, id := range found {
			alive[id] = true
		}
	}
	return alive, calls, nil
}

// fetchAliveBatch calls videos.list (1 quota unit) for up to 50 IDs and returns
// those still available. called reports whether a request reached the API.
func fetchAliveBatch(ctx context.Context, client *http.Client, apiKey string, batch []string) (found []string, called bool, err error) {
	q := url.Values{"part": {"id"}, "id": {strings.Join(batch, ",")}, "key": {apiKey}}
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
	var payload struct {
		Items []struct {
			ID string `json:"id"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, true, err
	}
	for _, it := range payload.Items {
		found = append(found, it.ID)
	}
	return found, true, nil
}
