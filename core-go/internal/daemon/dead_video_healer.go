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
	if err != nil {
		d.logger.Warn("[DEAD_VIDEO_HEALER_WARN]", slog.String("scope", scope), slog.String("err", err.Error()))
		return
	}
	if len(rows) == 0 {
		return
	}

	allIDs := uniqueLinkedVideoIDs(rows)
	units := (len(allIDs) + 49) / 50
	if d.ytClient != nil {
		if err := d.ytClient.ReserveQuota(units, false); err != nil {
			d.logger.Info("[DEAD_VIDEO_HEALER_DEFERRED]", slog.String("scope", scope), slog.String("reason", "QUOTA_RESERVE"))
			return
		}
	}

	alive, err := fetchAliveVideoIDs(healCtx, apiKey, allIDs, d.ytClient)
	if err != nil {
		d.logger.Warn("[DEAD_VIDEO_HEALER_WARN]", slog.String("scope", scope), slog.String("err", err.Error()))
		return
	}
	if isMassDrop(len(allIDs), len(allIDs)-len(alive)) {
		msg := fmt.Sprintf("Dead-video healer (%s) aborted: %d/%d videos missing (>20%% guard)", scope, len(allIDs)-len(alive), len(allIDs))
		d.logger.Warn("[DEAD_VIDEO_HEALER_GUARD]", slog.String("msg", msg))
		sendRateLimitedAlert(healCtx, d, "healer_guard_"+scope, "Mass-wipe guard tripped", msg, true)
		return
	}

	applyVideoStates(healCtx, d, rows, alive, slog.String("scope", scope), slog.Int("videos_checked", len(allIDs)), slog.Int("quota_units", units))
}

// isMassDrop returns true when a single health check reports 100% or >20% missing items (likely API anomaly).
func isMassDrop(total, missing int) bool {
	if total == 0 || missing <= 0 {
		return false
	}
	return missing >= total || missing*5 > total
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
		if err := d.repo.ClearDeadMatchVideos(ctx, r.MatchID, deadP, deadB); err != nil {
			d.logger.Warn("[DEAD_VIDEO_CLEAR_ERR]", slog.Int64("match_id", r.MatchID), slog.String("err", err.Error()))
			continue
		}
		if deadP {
			healedPrimary++
		}
		if deadB {
			healedBackup++
		}
	}
	return healedPrimary, healedBackup
}

type httpErrorClassifier interface {
	ClassifyExternalHTTPError(statusCode int, body, op string) error
}

func fetchAliveVideoIDs(ctx context.Context, apiKey string, ids []string, classifier httpErrorClassifier) (map[string]videoState, error) {
	client := &http.Client{Timeout: 15 * time.Second}
	alive := make(map[string]videoState, len(ids))
	for start := 0; start < len(ids); start += 50 {
		end := min(start+50, len(ids))
		found, err := fetchAliveBatch(ctx, client, apiKey, ids[start:end], classifier)
		if err != nil {
			return alive, err
		}
		for id, state := range found {
			alive[id] = state
		}
	}
	return alive, nil
}

// fetchAliveBatch calls videos.list (1 quota unit) for up to 50 IDs and returns the state of those still available.
func fetchAliveBatch(ctx context.Context, client *http.Client, apiKey string, batch []string, classifier httpErrorClassifier) (map[string]videoState, error) {
	q := url.Values{"part": {"contentDetails,status"}, "id": {strings.Join(batch, ",")}, "key": {apiKey}}
	u := "https://www.googleapis.com/youtube/v3/videos?" + q.Encode()
	// Fixed Google host; only escaped query values vary, so this cannot be redirected.
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil) //nolint:gosec // G704: fixed host
	if err != nil {
		return nil, err
	}
	resp, err := client.Do(req) //nolint:gosec // G704: fixed host (see above)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		if classifier != nil {
			return nil, classifier.ClassifyExternalHTTPError(resp.StatusCode, string(body), "videos.list")
		}
		return nil, fmt.Errorf("videos.list status %d", resp.StatusCode)
	}
	return decodeVideoStates(resp.Body)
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
