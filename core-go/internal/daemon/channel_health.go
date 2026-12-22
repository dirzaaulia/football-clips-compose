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
)

// runChannelHealth verifies every registered channel once a day (1 quota unit per 50 channels).
func runChannelHealth(ctx context.Context, d *cycleDeps) {
	apiKey := os.Getenv("YOUTUBE_API_KEY")
	if apiKey == "" {
		return
	}
	checkCtx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	known, err := d.repo.ActiveChannelTitles(checkCtx)
	if err != nil {
		d.logger.Warn("[CHANNEL_CHECK_WARN]", slog.String("err", err.Error()))
		return
	}
	ids := make([]string, 0, len(known))
	for id := range known {
		ids = append(ids, id)
	}
	for start := 0; start < len(ids); start += 50 {
		batch := ids[start:min(start+50, len(ids))]
		if d.ytClient != nil {
			if err := d.ytClient.ReserveQuota(1, false); err != nil {
				d.logger.Info("[CHANNEL_CHECK_DEFERRED]", slog.String("reason", "QUOTA_RESERVE"))
				return
			}
		}
		titles, err := fetchChannelTitles(checkCtx, apiKey, batch, d.ytClient)
		if err != nil {
			d.logger.Warn("[CHANNEL_CHECK_WARN]", slog.String("err", err.Error()))
			return
		}
		missing := len(batch) - len(titles)
		if isMassDrop(len(batch), missing) {
			msg := fmt.Sprintf("Channel health aborted batch: %d/%d channels missing (>20%% guard)", missing, len(batch))
			d.logger.Warn("[CHANNEL_CHECK_GUARD]", slog.String("msg", msg))
			sendRateLimitedAlert(checkCtx, d, "channel_health_guard", "Channel health guard tripped", msg, true)
			continue
		}
		saveChannelChecks(checkCtx, d, batch, known, titles)
	}
}

func saveChannelChecks(ctx context.Context, d *cycleDeps, batch []string, known, titles map[string]string) {
	for _, id := range batch {
		title, exists := titles[id]
		if !exists {
			d.logger.Warn("[CHANNEL_GONE]", slog.String("channel_id", id), slog.String("title", known[id]))
		} else if known[id] != "" && known[id] != title {
			d.logger.Warn("[CHANNEL_RENAMED]", slog.String("channel_id", id),
				slog.String("was", known[id]), slog.String("now", title))
		}
		if err := d.repo.SaveChannelCheck(ctx, id, title, exists); err != nil {
			d.logger.Warn("[CHANNEL_CHECK_WARN]", slog.String("err", err.Error()))
		}
	}
}

// fetchChannelTitles returns the titles of the channels that still exist.
func fetchChannelTitles(ctx context.Context, apiKey string, batch []string, classifier httpErrorClassifier) (map[string]string, error) {
	q := url.Values{"part": {"snippet"}, "id": {strings.Join(batch, ",")}, "maxResults": {"50"}, "key": {apiKey}}
	// Fixed Google host; only escaped query values vary, so this cannot be redirected.
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, //nolint:gosec // G704: fixed host
		"https://www.googleapis.com/youtube/v3/channels?"+q.Encode(), nil)
	if err != nil {
		return nil, err
	}
	resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(req) //nolint:gosec // G704: fixed host
	if err != nil {
		return nil, fmt.Errorf("channels.list request failed")
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		if classifier != nil {
			return nil, classifier.ClassifyExternalHTTPError(resp.StatusCode, string(body), "channels.list")
		}
		return nil, fmt.Errorf("channels.list status %d", resp.StatusCode)
	}
	return decodeChannelTitles(resp.Body)
}

func decodeChannelTitles(body io.Reader) (map[string]string, error) {
	var payload struct {
		Items []struct {
			ID      string `json:"id"`
			Snippet struct {
				Title string `json:"title"`
			} `json:"snippet"`
		} `json:"items"`
	}
	if err := json.NewDecoder(body).Decode(&payload); err != nil {
		return nil, fmt.Errorf("decode channels.list: %w", err)
	}
	out := make(map[string]string, len(payload.Items))
	for _, it := range payload.Items {
		out[it.ID] = it.Snippet.Title
	}
	return out, nil
}
