package youtube

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type youtubeSearchPayload struct {
	Items []struct {
		ID struct {
			VideoID string `json:"videoId"`
		} `json:"id"`
		Snippet struct {
			Title        string `json:"title"`
			ChannelTitle string `json:"channelTitle"`
			ChannelID    string `json:"channelId"`
			PublishedAt  string `json:"publishedAt"`
		} `json:"snippet"`
	} `json:"items"`
}

func hasExactTwoTeamMatch(videos []domain.VideoCandidate, match domain.Match) bool {
	homeNorm := normalizeText(match.HomeTeamName)
	awayNorm := normalizeText(match.AwayTeamName)
	for _, v := range videos {
		tNorm := normalizeText(v.Title)
		if teamMatchesTitle(tNorm, homeNorm) && teamMatchesTitle(tNorm, awayNorm) {
			return true
		}
	}
	return false
}

func (c *Client) searchAPI(ctx context.Context, query string) ([]domain.VideoCandidate, error) {
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/youtube/v3/search?part=snippet&q=%s&type=video&maxResults=5&key=%s",
		url.QueryEscape(query),
		url.QueryEscape(c.apiKey),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, redactAPIKeyError("create youtube search req", err, c.apiKey)
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, redactAPIKeyError("execute youtube search", err, c.apiKey)
	}
	defer resp.Body.Close()
	c.recordQuota(100)

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("youtube search failed with status %d", resp.StatusCode)
	}
	var payload youtubeSearchPayload
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, fmt.Errorf("decode youtube search: %w", err)
	}
	return mapSearchItems(payload), nil
}

func mapSearchItems(payload youtubeSearchPayload) []domain.VideoCandidate {
	var candidates []domain.VideoCandidate
	for _, it := range payload.Items {
		vid := it.ID.VideoID
		if vid == "" {
			continue
		}
		channelTitle := it.Snippet.ChannelTitle
		channelID := it.Snippet.ChannelID
		pubTime, _ := time.Parse(time.RFC3339, it.Snippet.PublishedAt)

		candidates = append(candidates, domain.VideoCandidate{
			VideoID:         vid,
			Title:           strings.TrimSpace(it.Snippet.Title),
			ChannelTitle:    &channelTitle,
			ChannelHandle:   it.Snippet.ChannelTitle,
			ChannelID:       &channelID,
			PublishedAt:     &pubTime,
			IsEmbeddable:    true,
			WatchabilityPct: 100.0,
			Source:          "API",
		})
	}
	return candidates
}

func redactAPIKeyError(op string, err error, apiKey string) error {
	if err == nil {
		return nil
	}
	msg := err.Error()
	if apiKey != "" {
		msg = strings.ReplaceAll(msg, apiKey, "[REDACTED]")
	}
	return fmt.Errorf("%s: %w", op, errors.New(msg))
}
