package daemon

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"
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

	seen := make(map[string]struct{}, len(rows)*2)
	var allIDs []string
	for _, r := range rows {
		if r.PrimaryVideoID != "" {
			if _, ok := seen[r.PrimaryVideoID]; !ok {
				seen[r.PrimaryVideoID] = struct{}{}
				allIDs = append(allIDs, r.PrimaryVideoID)
			}
		}
		if r.BackupVideoID != "" {
			if _, ok := seen[r.BackupVideoID]; !ok {
				seen[r.BackupVideoID] = struct{}{}
				allIDs = append(allIDs, r.BackupVideoID)
			}
		}
	}

	alive, calls, err := fetchAliveVideoIDs(healCtx, apiKey, allIDs)
	if calls > 0 && d.ytClient != nil {
		d.ytClient.RecordExternalQuota(calls)
	}
	if err != nil {
		d.logger.Warn("[DEAD_VIDEO_HEALER_WARN]", slog.String("err", err.Error()))
		return
	}

	healedPrimary, healedBackup := 0, 0
	for _, r := range rows {
		deadP := r.PrimaryVideoID != "" && !alive[r.PrimaryVideoID]
		deadB := r.BackupVideoID != "" && !alive[r.BackupVideoID]
		if !deadP && !deadB {
			continue
		}
		if err := d.repo.ClearDeadMatchVideos(healCtx, r.MatchID, deadP, deadB); err == nil {
			if deadP {
				healedPrimary++
			}
			if deadB {
				healedBackup++
			}
		}
	}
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

func fetchAliveVideoIDs(ctx context.Context, apiKey string, ids []string) (map[string]bool, int, error) {
	client := &http.Client{Timeout: 15 * time.Second}
	alive := make(map[string]bool, len(ids))
	calls := 0

	for start := 0; start < len(ids); start += 50 {
		end := start + 50
		if end > len(ids) {
			end = len(ids)
		}
		u := fmt.Sprintf("https://www.googleapis.com/youtube/v3/videos?part=id&id=%s&key=%s", strings.Join(ids[start:end], ","), apiKey)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return alive, calls, err
		}
		resp, err := client.Do(req)
		if err != nil {
			return alive, calls, err
		}
		calls++
		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			return alive, calls, fmt.Errorf("videos.list status %d", resp.StatusCode)
		}
		var payload struct {
			Items []struct {
				ID string `json:"id"`
			} `json:"items"`
		}
		err = json.NewDecoder(resp.Body).Decode(&payload)
		resp.Body.Close()
		if err != nil {
			return alive, calls, err
		}
		for _, it := range payload.Items {
			alive[it.ID] = true
		}
	}
	return alive, calls, nil
}
