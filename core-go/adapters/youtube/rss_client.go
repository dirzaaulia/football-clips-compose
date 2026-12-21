package youtube

import (
	"context"
	"encoding/xml"
	"errors"
	"fmt"
	"html"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ErrChannelDead indicates the YouTube channel RSS feed returned 404 or 410.
var ErrChannelDead = errors.New("channel dead")

// AtomFeed maps standard YouTube XML RSS response.
type AtomFeed struct {
	XMLName xml.Name    `xml:"feed"`
	Entries []AtomEntry `xml:"entry"`
}

// AtomEntry models single video item in RSS feed.
type AtomEntry struct {
	VideoID   string `xml:"videoId"`
	Title     string `xml:"title"`
	Published string `xml:"published"`
	Author    struct {
		Name string `xml:"name"`
	} `xml:"author"`
	ChannelID string `xml:"channelId"`
}

type cachedFeed struct {
	fetchedAt time.Time
	videos    []domain.VideoCandidate
}

// RSSClient fetches public YouTube video uploads with 0 quota consumption.
type RSSClient struct {
	baseURL          string
	httpClient       *http.Client
	cacheTTL         time.Duration
	deadTTL          time.Duration
	cacheMu          sync.RWMutex
	cache            map[string]cachedFeed
	deadChannels     map[string]time.Time
	rateLimitedUntil time.Time
}

// NewRSSClient instantiates the zero-quota RSS discovery client.
func NewRSSClient() *RSSClient {
	return &RSSClient{
		baseURL:      "https://www.youtube.com/feeds/videos.xml",
		httpClient:   &http.Client{Timeout: 10 * time.Second},
		cacheTTL:     180 * time.Second,
		deadTTL:      7 * 24 * time.Hour,
		cache:        make(map[string]cachedFeed),
		deadChannels: make(map[string]time.Time),
	}
}

// IsChannelDead returns true if the channel previously returned 404 or 410.
func (c *RSSClient) IsChannelDead(channelID string) bool {
	c.cacheMu.RLock()
	defer c.cacheMu.RUnlock()
	expiry, exists := c.deadChannels[channelID]
	return exists && time.Now().Before(expiry)
}

func (c *RSSClient) markChannelDead(channelID string) {
	now := time.Now()
	c.cacheMu.Lock()
	defer c.cacheMu.Unlock()
	if len(c.deadChannels) > 500 {
		for k, exp := range c.deadChannels {
			if now.After(exp) {
				delete(c.deadChannels, k)
			}
		}
	}
	c.deadChannels[channelID] = now.Add(c.deadTTL)
}

// IsRateLimited reports whether RSS fetching is temporarily backed off due to 429/403/5xx.
func (c *RSSClient) IsRateLimited() bool {
	c.cacheMu.RLock()
	defer c.cacheMu.RUnlock()
	return !c.rateLimitedUntil.IsZero() && time.Now().Before(c.rateLimitedUntil)
}

func (c *RSSClient) markRateLimited() {
	c.cacheMu.Lock()
	defer c.cacheMu.Unlock()
	until := time.Now().Add(5 * time.Minute)
	if until.After(c.rateLimitedUntil) {
		c.rateLimitedUntil = until
	}
}

// FetchRecentVideos fetches latest 15 uploads from a channel via RSS.
func (c *RSSClient) FetchRecentVideos(ctx context.Context, channelID string) ([]domain.VideoCandidate, error) {
	if channelID == "" || c.IsChannelDead(channelID) || c.IsRateLimited() {
		return nil, nil
	}
	if vids, hit := c.readCached(channelID); hit {
		return vids, nil
	}
	candidates, err := c.fetchFeedHTTP(ctx, channelID)
	if err != nil {
		return nil, err
	}
	c.writeCached(channelID, candidates)
	return candidates, nil
}

func (c *RSSClient) readCached(channelID string) ([]domain.VideoCandidate, bool) {
	c.cacheMu.RLock()
	defer c.cacheMu.RUnlock()
	cached, ok := c.cache[channelID]
	if ok && time.Since(cached.fetchedAt) < c.cacheTTL {
		return cached.videos, true
	}
	return nil, false
}

func (c *RSSClient) writeCached(channelID string, videos []domain.VideoCandidate) {
	now := time.Now()
	c.cacheMu.Lock()
	defer c.cacheMu.Unlock()
	if len(c.cache) > 500 {
		for k, entry := range c.cache {
			if now.Sub(entry.fetchedAt) >= c.cacheTTL {
				delete(c.cache, k)
			}
		}
	}
	c.cache[channelID] = cachedFeed{fetchedAt: now, videos: videos}
}

func (c *RSSClient) fetchFeedHTTP(ctx context.Context, channelID string) ([]domain.VideoCandidate, error) {
	endpoint := fmt.Sprintf("%s?channel_id=%s", c.baseURL, url.QueryEscape(channelID))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("create rss req %s: %w", channelID, err)
	}
	req.Header.Set("User-Agent", "FootballClips-Go/1.0 (RSS Atom; Zero-Quota)")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetch rss %s: %w", channelID, err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode == http.StatusNotFound || resp.StatusCode == http.StatusGone {
		c.markChannelDead(channelID)
		return nil, fmt.Errorf("%w: %s (HTTP %d)", ErrChannelDead, channelID, resp.StatusCode)
	}
	if resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode == http.StatusForbidden || resp.StatusCode >= 500 {
		c.markRateLimited()
		return nil, fmt.Errorf("rss rate limited/blocked (HTTP %d) for channel %s", resp.StatusCode, channelID)
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("rss unexpected status %d for channel %s", resp.StatusCode, channelID)
	}
	return decodeAtomEntries(resp, channelID)
}

func decodeAtomEntries(resp *http.Response, channelID string) ([]domain.VideoCandidate, error) {
	var feed AtomFeed
	if err := xml.NewDecoder(resp.Body).Decode(&feed); err != nil {
		return nil, fmt.Errorf("decode rss xml %s: %w", channelID, err)
	}
	var candidates []domain.VideoCandidate
	for _, entry := range feed.Entries {
		if entry.VideoID == "" {
			continue
		}
		pubTime, _ := time.Parse(time.RFC3339, entry.Published)
		channelTitle := entry.Author.Name
		cID := entry.ChannelID
		if cID == "" {
			cID = channelID
		}
		candidates = append(candidates, domain.VideoCandidate{
			VideoID:         entry.VideoID,
			Title:           html.UnescapeString(entry.Title),
			ChannelTitle:    &channelTitle,
			ChannelHandle:   entry.Author.Name,
			ChannelID:       &cID,
			PublishedAt:     &pubTime,
			IsEmbeddable:    true,
			WatchabilityPct: 100.0,
			Source:          "RSS",
		})
	}
	return candidates, nil
}
