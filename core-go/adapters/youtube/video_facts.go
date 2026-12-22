package youtube

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type videoFactsPayload struct {
	Items []struct {
		ID      string `json:"id"`
		Snippet struct {
			ChannelID    string `json:"channelId"`
			ChannelTitle string `json:"channelTitle"`
			Title        string `json:"title"`
			PublishedAt  string `json:"publishedAt"`
		} `json:"snippet"`
		ContentDetails struct {
			Duration string `json:"duration"`
		} `json:"contentDetails"`
	} `json:"items"`
}

// FetchVideoFacts resolves channel, title, publish time and duration for linked videos (videos.list, 1 unit per 50 ids).
// Videos YouTube no longer returns are simply absent from the result.
func (c *Client) FetchVideoFacts(ctx context.Context, ids []string) (map[string]domain.VideoFact, error) {
	out := make(map[string]domain.VideoFact, len(ids))
	for start := 0; start < len(ids); start += 50 {
		batch := ids[start:min(start+50, len(ids))]
		payload, err := c.fetchFactsBatch(ctx, batch)
		if err != nil {
			return out, err
		}
		for _, it := range payload.Items {
			f := domain.VideoFact{ID: it.ID, ChannelID: it.Snippet.ChannelID, ChannelTitle: it.Snippet.ChannelTitle, Title: it.Snippet.Title,
				DurationSeconds: ParseISODuration(it.ContentDetails.Duration)}
			if t, err := time.Parse(time.RFC3339, it.Snippet.PublishedAt); err == nil {
				f.PublishedAt = &t
			}
			out[it.ID] = f
		}
	}
	return out, nil
}

func (c *Client) fetchFactsBatch(ctx context.Context, batch []string) (videoFactsPayload, error) {
	var payload videoFactsPayload
	if c.apiKey == "" {
		return payload, fmt.Errorf("video facts unavailable: no api key")
	}
	if err := c.ReserveQuota(1, false); err != nil {
		return payload, err
	}
	endpoint := fmt.Sprintf("https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=%s&key=%s",
		url.QueryEscape(strings.Join(batch, ",")), url.QueryEscape(c.apiKey))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		c.RefundQuota(1)
		return payload, redactAPIKeyError("create video facts req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return payload, redactAPIKeyError("execute video facts", err, c.apiKey)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return payload, c.classifyHTTPError(resp, "video facts")
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return payload, fmt.Errorf("decode video facts: %w", err)
	}
	return payload, nil
}
