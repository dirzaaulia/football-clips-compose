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
	if c.apiKey == "" || c.GetRemainingQuota() < 100 {
		return false
	}
	if c.ignoreAgeGuard {
		return true
	}
	ageHours := time.Since(match.UTCDate).Hours()
	isMissingOrSubOptimal := match.HighlightVideoID == nil || *match.HighlightVideoID == "" ||
		match.HasGeoDeficit() || match.HasEmbedDeficit()
	if isMissingOrSubOptimal && c.GetRemainingQuota() >= domain.QuotaSafetyFloor+200 {
		return ageHours <= 1080.0
	}
	return ageHours <= 336.0
}

func (c *Client) searchAPI(ctx context.Context, query string) ([]domain.VideoCandidate, error) {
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

func (c *Client) filterCandidates(videos []domain.VideoCandidate, match domain.Match) []domain.VideoCandidate {
	homeNorm := normalizeText(match.HomeTeamName)
	awayNorm := normalizeText(match.AwayTeamName)

	var filtered []domain.VideoCandidate
	for _, v := range videos {
		tNorm := normalizeText(v.Title)
		bothTeams := teamMatchesTitle(tNorm, homeNorm) && teamMatchesTitle(tNorm, awayNorm)
		if !teamMatchesTitle(tNorm, homeNorm) && !teamMatchesTitle(tNorm, awayNorm) {
			continue
		}
		if c.taxonomy != nil && c.taxonomy.Evaluate(v.Title).IsNegative {
			continue
		}
		if !c.acceptCandidateChannel(&v, match, bothTeams) {
			continue
		}
		if v.PublishedAt != nil && !match.UTCDate.IsZero() && v.PublishedAt.Before(match.UTCDate.Add(30*time.Minute)) {
			continue
		}
		filtered = append(filtered, v)
	}
	return filtered
}

func (c *Client) acceptCandidateChannel(v *domain.VideoCandidate, match domain.Match, bothTeams bool) bool {
	if v.ChannelID == nil || *v.ChannelID == "" {
		_, allowed := c.IsOfficialChannel("")
		return allowed
	}
	tier, allowed := c.IsOfficialChannel(*v.ChannelID)
	if allowed {
		if tier > 0 && v.Tier == 0 {
			v.Tier = tier
		}
		return true
	}
	needsBackup := match.HasGeoDeficit() || match.HasEmbedDeficit()
	isMissing := match.HighlightVideoID == nil || *match.HighlightVideoID == ""
	isSafeFallback := v.Source == "API" && bothTeams &&
		(isCupOrWildcardComp(match.CompetitionID) || needsBackup || isMissing) &&
		(c.taxonomy == nil || c.taxonomy.HasPositiveHighlight(v.Title))
	if !isSafeFallback {
		return false
	}
	v.Tier = 0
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

// fetchUploadsPlaylistAPI fetches a channel's latest 10 uploads via official playlistItems.list (1 quota unit)
// as an automatic failover when youtube.com/feeds/videos.xml RSS returns 429/403.
func (c *Client) fetchUploadsPlaylistAPI(ctx context.Context, channelID string) ([]domain.VideoCandidate, error) {
	if !strings.HasPrefix(channelID, "UC") || len(channelID) < 4 || c.apiKey == "" || c.GetRemainingQuota() < 1 {
		return nil, fmt.Errorf("cannot fetch uploads playlist for %s", channelID)
	}
	playlistID := "UU" + channelID[2:]
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=%s&maxResults=50&key=%s",
		url.QueryEscape(playlistID),
		url.QueryEscape(c.apiKey),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, redactAPIKeyError("create playlistItems req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, redactAPIKeyError("execute playlistItems", err, c.apiKey)
	}
	defer resp.Body.Close()
	c.recordQuota(1)
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("playlistItems status %d for %s", resp.StatusCode, playlistID)
	}
	var payload struct {
		Items []struct {
			Snippet struct {
				Title        string `json:"title"`
				ChannelTitle string `json:"channelTitle"`
				ChannelID    string `json:"channelId"`
				PublishedAt  string `json:"publishedAt"`
				ResourceID   struct {
					VideoID string `json:"videoId"`
				} `json:"resourceId"`
			} `json:"snippet"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, fmt.Errorf("decode playlistItems: %w", err)
	}
	var candidates []domain.VideoCandidate
	for _, it := range payload.Items {
		vid := it.Snippet.ResourceID.VideoID
		if vid == "" {
			continue
		}
		chTitle := it.Snippet.ChannelTitle
		chID := it.Snippet.ChannelID
		if chID == "" {
			chID = channelID
		}
		var pubPtr *time.Time
		if t, err := time.Parse(time.RFC3339, it.Snippet.PublishedAt); err == nil {
			pubPtr = &t
		}
		candidates = append(candidates, domain.VideoCandidate{
			VideoID:         vid,
			Title:           strings.TrimSpace(it.Snippet.Title),
			ChannelTitle:    &chTitle,
			ChannelHandle:   chTitle,
			ChannelID:       &chID,
			PublishedAt:     pubPtr,
			IsEmbeddable:    true,
			WatchabilityPct: 100.0,
			Source:          "API",
		})
	}
	return candidates, nil
}
