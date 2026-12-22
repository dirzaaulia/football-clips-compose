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

// maxUploadScanPages bounds one channel scan to the 20,000 uploads YouTube exposes per playlist.
const maxUploadScanPages = 400

// ListUploadsSince reads a channel's uploads back to since (1 quota unit per 50 videos).
func (c *Client) ListUploadsSince(ctx context.Context, channelID string, since time.Time) ([]domain.VideoCandidate, error) {
	if !strings.HasPrefix(channelID, "UC") || c.apiKey == "" {
		return nil, fmt.Errorf("cannot list uploads of %s", channelID)
	}
	var out []domain.VideoCandidate
	token := ""
	seenTokens := make(map[string]struct{})
	for range maxUploadScanPages {
		page, err := c.uploadsPage(ctx, channelID, token)
		if err != nil {
			return nil, err
		}
		videos := page.toCandidates(channelID)
		reachedEnd := page.NextPageToken == "" || len(videos) == 0
		for _, v := range videos {
			if v.PublishedAt != nil && v.PublishedAt.Before(since) {
				reachedEnd = true
				continue
			}
			out = append(out, v)
		}
		if reachedEnd {
			return out, nil
		}
		if _, dup := seenTokens[page.NextPageToken]; dup {
			return out, fmt.Errorf("repeated nextPageToken while listing %s", channelID)
		}
		seenTokens[page.NextPageToken] = struct{}{}
		token = page.NextPageToken
	}
	return out, nil
}

func (c *Client) uploadsPage(ctx context.Context, channelID, token string) (playlistItemsPayload, error) {
	var payload playlistItemsPayload
	q := url.Values{
		"part": {"snippet"}, "playlistId": {"UU" + channelID[2:]}, "maxResults": {"50"}, "key": {c.apiKey},
	}
	if token != "" {
		q.Set("pageToken", token)
	}
	if err := c.ReserveQuota(1, false); err != nil {
		return payload, fmt.Errorf("list uploads %s: %w", channelID, err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		"https://www.googleapis.com/youtube/v3/playlistItems?"+q.Encode(), nil)
	if err != nil {
		c.RefundQuota(1)
		return payload, redactAPIKeyError("create playlistItems req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return payload, redactAPIKeyError("execute playlistItems", err, c.apiKey)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode == http.StatusNotFound {
		return payload, nil // a channel without uploads has no uploads playlist
	}
	if resp.StatusCode != http.StatusOK {
		return payload, c.classifyHTTPError(resp, "playlistItems "+channelID)
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return payload, fmt.Errorf("decode playlistItems: %w", err)
	}
	return payload, nil
}

// FilterCandidates applies the discovery filters (teams, sport, negative terms, official channel, publish time).
func (c *Client) FilterCandidates(videos []domain.VideoCandidate, match domain.Match) []domain.VideoCandidate {
	return c.filterCandidates(videos, match)
}
