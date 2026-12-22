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

func (c *Client) canRunAPISearch(match domain.Match) bool {
	if c.apiKey == "" || !c.CanSearch() {
		return false
	}
	if c.ignoreAgeGuard {
		return true
	}
	if match.HighlightVideoID != nil && *match.HighlightVideoID != "" {
		return false // later uploads reach the catalog through WebSub and playlist reads
	}
	sweeps := 0
	if match.RegionInfo != nil {
		sweeps = match.RegionInfo.SweepCount
	}
	return (sweeps == firstSearchSweep || sweeps == lastSearchSweep) && time.Since(match.UTCDate).Hours() <= 1080.0
}

// A missing highlight is searched twice at most: once early and once after later sweeps found nothing.
const (
	firstSearchSweep = 1
	lastSearchSweep  = 5
)

func (c *Client) searchAPI(ctx context.Context, query string) ([]domain.VideoCandidate, error) {
	if !c.CanSearch() {
		return nil, domain.ErrQuotaExhausted
	}
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/youtube/v3/search?part=snippet&q=%s&type=video&maxResults=10&key=%s",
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
	defer func() { _ = resp.Body.Close() }()
	c.recordSearch()

	if resp.StatusCode != http.StatusOK {
		return nil, c.classifyHTTPError(resp, "youtube search")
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
		var pubPtr *time.Time
		if t, err := time.Parse(time.RFC3339, it.Snippet.PublishedAt); err == nil {
			pubPtr = &t
		}

		candidates = append(candidates, domain.VideoCandidate{
			VideoID:         vid,
			Title:           strings.TrimSpace(it.Snippet.Title),
			ChannelTitle:    &channelTitle,
			ChannelHandle:   it.Snippet.ChannelTitle,
			ChannelID:       &channelID,
			PublishedAt:     pubPtr,
			IsEmbeddable:    true,
			WatchabilityPct: 100.0,
			Source:          "API",
		})
	}
	return candidates
}

// RejectsTitle reports whether the title rules refuse a video as a match highlight.
func (c *Client) RejectsTitle(title string) bool {
	return domain.IsNonFootballTitle(title) || (c.taxonomy != nil && c.taxonomy.Evaluate(title).IsNegative)
}

func (c *Client) filterCandidates(videos []domain.VideoCandidate, match domain.Match) []domain.VideoCandidate {
	homeNorm := normalizeText(match.HomeTeamName)
	awayNorm := normalizeText(match.AwayTeamName)

	var filtered []domain.VideoCandidate
	for _, v := range videos {
		tNorm := normalizeText(v.Title)
		if !teamMatchesTitle(tNorm, homeNorm) && !teamMatchesTitle(tNorm, awayNorm) {
			continue
		}
		if c.RejectsTitle(v.Title) {
			continue
		}
		if !c.acceptCandidateChannel(&v) {
			continue
		}
		v.HasKeyword = c.taxonomy != nil && c.taxonomy.HasPositiveHighlight(v.Title)
		if v.PublishedAt != nil && !match.UTCDate.IsZero() && v.PublishedAt.Before(match.UTCDate.Add(30*time.Minute)) {
			continue
		}
		filtered = append(filtered, v)
	}
	return filtered
}

// acceptCandidateChannel admits only candidates from the official whitelist (club, league, broadcaster).
// Unofficial channels are rejected unconditionally, even when the match has a geo or embed deficit.
func (c *Client) acceptCandidateChannel(v *domain.VideoCandidate) bool {
	if v.ChannelID == nil || *v.ChannelID == "" {
		_, allowed := c.IsOfficialChannel("")
		return allowed
	}
	tier, allowed := c.IsOfficialChannel(*v.ChannelID)
	if !allowed {
		return false
	}
	if tier > 0 && v.Tier == 0 {
		v.Tier = tier
	}
	return true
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

// fetchUploadsPlaylistAPI fetches a channel's latest 50 uploads via official playlistItems.list (1 quota unit)
// as an automatic failover when youtube.com/feeds/videos.xml RSS returns 429/403.
func (c *Client) fetchUploadsPlaylistAPI(ctx context.Context, channelID string) ([]domain.VideoCandidate, error) {
	if !strings.HasPrefix(channelID, "UC") || len(channelID) < 4 || c.apiKey == "" {
		return nil, fmt.Errorf("cannot fetch uploads playlist for %s", channelID)
	}
	if err := c.ReserveQuota(1, true); err != nil {
		return nil, err
	}
	playlistID := "UU" + channelID[2:]
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=%s&maxResults=50&key=%s",
		url.QueryEscape(playlistID),
		url.QueryEscape(c.apiKey),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		c.RefundQuota(1)
		return nil, redactAPIKeyError("create playlistItems req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, redactAPIKeyError("execute playlistItems", err, c.apiKey)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil, c.classifyHTTPError(resp, "playlistItems "+playlistID)
	}
	var payload playlistItemsPayload
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, fmt.Errorf("decode playlistItems: %w", err)
	}
	return payload.toCandidates(channelID), nil
}
