package youtube

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type shortStatsPayload struct {
	Items []struct {
		ID         string `json:"id"`
		Statistics struct {
			LikeCount *string `json:"likeCount"`
			ViewCount string  `json:"viewCount"`
		} `json:"statistics"`
		Status struct {
			Embeddable    bool   `json:"embeddable"`
			PrivacyStatus string `json:"privacyStatus"`
		} `json:"status"`
	} `json:"items"`
}

// FetchShortStats returns live like/view counts (videos.list, 1 unit per 50 ids). Videos YouTube no longer serves
// publicly are absent from the result so callers can retire them.
func (c *Client) FetchShortStats(ctx context.Context, ids []string) (map[string]domain.ShortStats, error) {
	out := make(map[string]domain.ShortStats, len(ids))
	for start := 0; start < len(ids); start += 50 {
		payload, err := c.fetchShortStatsBatch(ctx, ids[start:min(start+50, len(ids))])
		if err != nil {
			return out, err
		}
		for _, it := range payload.Items {
			if it.Status.PrivacyStatus != "public" {
				continue
			}
			st := domain.ShortStats{Embeddable: it.Status.Embeddable}
			st.Views, _ = strconv.ParseInt(it.Statistics.ViewCount, 10, 64)
			if it.Statistics.LikeCount != nil {
				if n, perr := strconv.ParseInt(*it.Statistics.LikeCount, 10, 64); perr == nil {
					st.Likes = &n
				}
			}
			out[it.ID] = st
		}
	}
	return out, nil
}

func (c *Client) fetchShortStatsBatch(ctx context.Context, batch []string) (shortStatsPayload, error) {
	var payload shortStatsPayload
	if c.apiKey == "" {
		return payload, fmt.Errorf("short stats unavailable: no api key")
	}
	if err := c.ReserveQuota(1, false); err != nil {
		return payload, err
	}
	endpoint := fmt.Sprintf("https://www.googleapis.com/youtube/v3/videos?part=statistics,status&id=%s&key=%s",
		url.QueryEscape(strings.Join(batch, ",")), url.QueryEscape(c.apiKey))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		c.RefundQuota(1)
		return payload, redactAPIKeyError("create short stats req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return payload, redactAPIKeyError("execute short stats", err, c.apiKey)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return payload, c.classifyHTTPError(resp, "short stats")
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return payload, fmt.Errorf("decode short stats: %w", err)
	}
	return payload, nil
}
