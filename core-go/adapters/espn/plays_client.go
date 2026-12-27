package espn

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const (
	defaultCoreBaseURL = "https://sports.core.api.espn.com/v2/sports/soccer/leagues"
	maxESPNBodyBytes   = 4 << 20
)

// ErrNotFound signals that upstream ESPN returned 404/410 for the requested resource.
var ErrNotFound = errors.New("upstream resource not found")

type cachedTacticsEntry struct {
	data      *domain.RawTacticsInput
	expiresAt time.Time
}

type tacticsSwrCache struct {
	mu      sync.RWMutex
	entries map[int64]cachedTacticsEntry
	order   []int64
}

func newTacticsSwrCache() *tacticsSwrCache {
	return &tacticsSwrCache{entries: make(map[int64]cachedTacticsEntry)}
}

func (c *tacticsSwrCache) get(id int64, now time.Time) (*domain.RawTacticsInput, *domain.RawTacticsInput) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	ent, ok := c.entries[id]
	if !ok {
		return nil, nil
	}
	if now.Before(ent.expiresAt) {
		return ent.data, ent.data
	}
	return nil, ent.data
}

func (c *tacticsSwrCache) put(id int64, data *domain.RawTacticsInput, ttl time.Duration, now time.Time) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, exists := c.entries[id]; !exists {
		if len(c.order) >= 200 {
			oldest := c.order[0]
			c.order = c.order[1:]
			delete(c.entries, oldest)
		}
		c.order = append(c.order, id)
	}
	c.entries[id] = cachedTacticsEntry{data: data, expiresAt: now.Add(ttl)}
}

var _ ports.TacticsProvider = (*Client)(nil)

func (c *Client) getTacticsCache() *tacticsSwrCache {
	c.tacticsMu.Lock()
	defer c.tacticsMu.Unlock()
	if c.tacticsCache == nil {
		c.tacticsCache = newTacticsSwrCache()
	}
	return c.tacticsCache
}

// SetTacticsURLs overrides site and core ESPN API base URLs (used in tests).
func (c *Client) SetTacticsURLs(siteBaseURL, coreBaseURL string) {
	c.tacticsMu.Lock()
	defer c.tacticsMu.Unlock()
	c.baseURL = strings.TrimRight(siteBaseURL, "/")
	c.coreBaseURL = strings.TrimRight(coreBaseURL, "/")
}

func (c *Client) getCoreBaseURL() string {
	c.tacticsMu.RLock()
	defer c.tacticsMu.RUnlock()
	if c.coreBaseURL != "" {
		return c.coreBaseURL
	}
	return defaultCoreBaseURL
}

// FetchRawTactics downloads summary + paginated core plays with SWR caching.
func (c *Client) FetchRawTactics(
	ctx context.Context,
	matchID int64,
	compCode string,
	compSlug string,
	isLive bool,
	meta *domain.Match,
) (*domain.RawTacticsInput, error) {
	now := time.Now().UTC()
	cache := c.getTacticsCache()
	if fresh, _ := cache.get(matchID, now); fresh != nil {
		return fresh, nil
	}
	slug := c.resolveSlug(compCode, compSlug)
	summary, err := c.fetchSummaryDoc(ctx, slug, matchID)
	if err != nil {
		if _, stale := cache.get(matchID, now); stale != nil {
			return stale, nil
		}
		return nil, fmt.Errorf("fetch espn summary %d: %w", matchID, err)
	}
	corePlays := c.fetchCorePlaysPages(ctx, slug, matchID)
	raw := parseSummaryAndPlays(matchID, compCode, meta, summary, corePlays)
	cache.put(matchID, raw, tacticsTTL(raw.Status, isLive), now)
	return raw, nil
}

func tacticsTTL(status string, isLive bool) time.Duration {
	if isLive {
		return 30 * time.Second
	}
	if status == "SCHEDULED" || status == "TIMED" {
		return 5 * time.Minute
	}
	return 24 * time.Hour
}

func (c *Client) resolveSlug(compCode, compSlug string) string {
	candidate := strings.TrimSpace(compSlug)
	if candidate != "" && !strings.ContainsAny(candidate, "/?#\\") {
		for _, comp := range domain.Feeds() {
			if comp.Slug == candidate {
				return candidate
			}
		}
	}
	if comp, ok := domain.Feed(compCode); ok {
		return comp.Slug
	}
	return "eng.1"
}

func (c *Client) fetchSummaryDoc(ctx context.Context, slug string, matchID int64) (*rawEspnSummaryDoc, error) {
	c.tacticsMu.RLock()
	primary, fallback := c.baseURL, c.fallbackBaseURL
	c.tacticsMu.RUnlock()

	var lastErr error
	for _, host := range c.breaker.orderedHosts(primary, fallback) {
		doc, err := c.fetchSummaryDocFromHost(ctx, host, slug, matchID)
		if errors.Is(err, ErrNotFound) {
			return nil, err
		}
		if err != nil {
			lastErr = err
			continue
		}
		c.breaker.recordSuccess(host)
		return doc, nil
	}
	return nil, lastErr
}

// fetchSummaryDocFromHost performs one summary request; circuit-breaker failures
// are recorded here, successes by the caller.
func (c *Client) fetchSummaryDocFromHost(ctx context.Context, host, slug string, matchID int64) (*rawEspnSummaryDoc, error) {
	reqCtx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	url := fmt.Sprintf("%s/%s/summary?event=%d", strings.TrimRight(host, "/"), slug, matchID)
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "FootballClips-Go/1.0 (Zero-Quota ESPN Engine)")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		c.breaker.recordFailure(host, 0)
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode == http.StatusNotFound || resp.StatusCode == http.StatusGone {
		return nil, fmt.Errorf("summary http %d: %w", resp.StatusCode, ErrNotFound)
	}
	if resp.StatusCode != http.StatusOK {
		c.breaker.recordFailure(host, resp.StatusCode)
		return nil, fmt.Errorf("summary http %d", resp.StatusCode)
	}
	var doc rawEspnSummaryDoc
	if err := json.NewDecoder(io.LimitReader(resp.Body, maxESPNBodyBytes)).Decode(&doc); err != nil {
		return nil, err
	}
	return &doc, nil
}

func (c *Client) fetchCorePlaysPages(ctx context.Context, slug string, matchID int64) []rawCorePlayItem {
	reqCtx, cancel := context.WithTimeout(ctx, 8*time.Second)
	defer cancel()
	base := c.getCoreBaseURL()
	var all []rawCorePlayItem
	for page := 1; page <= 4; page++ {
		url := fmt.Sprintf("%s/%s/events/%d/competitions/%d/plays?limit=500&page=%d", base, slug, matchID, matchID, page)
		pageDoc, err := c.doCorePlaysReq(reqCtx, url)
		if err != nil || pageDoc == nil || len(pageDoc.Items) == 0 {
			break
		}
		all = append(all, pageDoc.Items...)
		if page >= pageDoc.PageCount || len(pageDoc.Items) < 500 {
			break
		}
	}
	return all
}

func (c *Client) doCorePlaysReq(ctx context.Context, url string) (*rawCorePlaysPage, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "FootballClips-Go/1.0 (Zero-Quota ESPN Engine)")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("core plays http %d", resp.StatusCode)
	}
	var doc rawCorePlaysPage
	if err := json.NewDecoder(io.LimitReader(resp.Body, maxESPNBodyBytes)).Decode(&doc); err != nil {
		return nil, err
	}
	_ = strconv.Itoa(doc.PageIndex)
	return &doc, nil
}
