package youtube

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const (
	uploadsCacheTTL = 20 * time.Minute
	maxUploadPages  = 4
)

type cachedUploads struct {
	videos  []domain.VideoCandidate
	fetched time.Time
	oldest  time.Time
	covered bool
}

// uploadsCache shares deep uploads scans across all matches of a cycle so a league channel is read once.
type uploadsCache struct {
	mu sync.Mutex
	m  map[string]cachedUploads
}

func (u *uploadsCache) get(channelID string, needBack time.Time) (cachedUploads, bool) {
	u.mu.Lock()
	defer u.mu.Unlock()
	e, ok := u.m[channelID]
	if !ok || time.Since(e.fetched) > uploadsCacheTTL {
		return cachedUploads{}, false
	}
	return e, e.covered || !e.oldest.After(needBack)
}

func (u *uploadsCache) put(channelID string, e cachedUploads) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.m == nil {
		u.m = make(map[string]cachedUploads)
	}
	u.m[channelID] = e
}

// uploadsReachBack reports whether a scan covers the window: the channel ran out of videos or the
// oldest scanned upload predates needBack.
func uploadsReachBack(videos []domain.VideoCandidate, hasNext bool, needBack time.Time) (time.Time, bool) {
	oldest := time.Now().UTC()
	for _, v := range videos {
		if v.PublishedAt != nil && v.PublishedAt.Before(oldest) {
			oldest = *v.PublishedAt
		}
	}
	return oldest, !hasNext || !oldest.After(needBack)
}

func (c *Client) fetchUploadsPage(ctx context.Context, channelID, token string) (playlistItemsPayload, error) {
	var payload playlistItemsPayload
	if !strings.HasPrefix(channelID, "UC") || len(channelID) < 4 || c.apiKey == "" {
		return payload, fmt.Errorf("cannot fetch uploads playlist for %s", channelID)
	}
	if err := c.ReserveQuota(1, true); err != nil {
		return payload, err
	}
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=UU%s&maxResults=50&pageToken=%s&key=%s",
		url.QueryEscape(channelID[2:]), url.QueryEscape(token), url.QueryEscape(c.apiKey),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		c.RefundQuota(1)
		return payload, redactAPIKeyError("create playlistItems page req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return payload, redactAPIKeyError("execute playlistItems page", err, c.apiKey)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return payload, c.classifyHTTPError(resp, "playlistItems page")
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return payload, fmt.Errorf("decode playlistItems page: %w", err)
	}
	return payload, nil
}

// deepUploads pages a channel's uploads (1 quota unit per 50 videos) until it reaches back past needBack.
func (c *Client) deepUploads(ctx context.Context, channelID string, needBack time.Time) ([]domain.VideoCandidate, bool) {
	if e, ok := c.uploads.get(channelID, needBack); ok {
		return e.videos, true
	}
	var all []domain.VideoCandidate
	token, covered := "", false
	var oldest time.Time
	for page := 0; page < maxUploadPages; page++ {
		payload, err := c.fetchUploadsPage(ctx, channelID, token)
		if err != nil {
			break
		}
		all = append(all, payload.toCandidates(channelID)...)
		var done bool
		oldest, done = uploadsReachBack(all, payload.NextPageToken != "", needBack)
		token = payload.NextPageToken
		if done {
			covered = true
			break
		}
	}
	if len(all) > 0 {
		c.uploads.put(channelID, cachedUploads{videos: all, fetched: time.Now(), oldest: oldest, covered: covered})
	}
	return all, covered
}

// fetchDeepCandidates scans every relevant official channel back past kickoff. allCovered is true when no
// channel left an unscanned window, so a paid search.list can not surface any additional official video.
func (c *Client) fetchDeepCandidates(ctx context.Context, match domain.Match, channelIDs []string) ([]domain.VideoCandidate, bool) {
	needBack := match.UTCDate // highlights are uploaded after the final whistle, never before kickoff
	var out []domain.VideoCandidate
	var mu sync.Mutex
	var wg sync.WaitGroup
	allCovered := len(channelIDs) > 0
	sem := make(chan struct{}, 6)
	for _, cid := range channelIDs {
		wg.Add(1)
		go func(channelID string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()
			vids, covered := c.deepUploads(ctx, channelID, needBack)
			matched := c.filterCandidates(vids, match)
			if len(matched) == 0 {
				matched = c.windowFallback(vids, match)
			}
			mu.Lock()
			out = append(out, matched...)
			allCovered = allCovered && covered
			mu.Unlock()
		}(cid)
	}
	wg.Wait()
	return out, allCovered
}

func mergeUniqueCandidates(base, extra []domain.VideoCandidate) []domain.VideoCandidate {
	seen := make(map[string]struct{}, len(base)+len(extra))
	for _, v := range base {
		seen[v.VideoID] = struct{}{}
	}
	for _, v := range extra {
		if _, dup := seen[v.VideoID]; !dup {
			seen[v.VideoID] = struct{}{}
			base = append(base, v)
		}
	}
	return base
}

const (
	windowFallbackMax   = 6
	windowFallbackAfter = 90 * time.Minute
	windowFallbackSpan  = 48 * time.Hour
)

// windowFallback keeps official uploads published shortly after the final whistle even when the title omits
// both team names (player-only or localized titles). The AI gateway still verifies each one, so this only
// widens what reaches it. Closest to kickoff+90m first, capped to protect gateway load.
func (c *Client) windowFallback(videos []domain.VideoCandidate, match domain.Match) []domain.VideoCandidate {
	if match.UTCDate.IsZero() {
		return nil
	}
	from, to := match.UTCDate.Add(windowFallbackAfter), match.UTCDate.Add(windowFallbackSpan)
	var out []domain.VideoCandidate
	for _, v := range videos {
		if v.PublishedAt == nil || v.PublishedAt.Before(from) || v.PublishedAt.After(to) {
			continue
		}
		if domain.IsNonFootballTitle(v.Title) || domain.TitleScoreConflicts(v.Title, match.HomeScore, match.AwayScore) ||
			(c.taxonomy != nil && c.taxonomy.Evaluate(v.Title).IsNegative) {
			continue
		}
		if !c.acceptCandidateChannel(&v) {
			continue
		}
		out = append(out, v)
	}
	sort.SliceStable(out, func(i, j int) bool {
		return out[i].PublishedAt.Sub(from).Abs() < out[j].PublishedAt.Sub(from).Abs()
	})
	if len(out) > windowFallbackMax {
		out = out[:windowFallbackMax]
	}
	return out
}
