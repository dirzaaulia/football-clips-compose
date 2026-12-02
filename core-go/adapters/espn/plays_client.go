package espn

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const defaultCoreBaseURL = "https://sports.core.api.espn.com/v2/sports/soccer/leagues"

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

var (
	clientTacticsMu    sync.Mutex
	clientTacticsCache = map[*Client]*tacticsSwrCache{}
	clientCoreURLs     = map[*Client]string{}
)

var _ ports.TacticsProvider = (*Client)(nil)

func (c *Client) getTacticsCache() *tacticsSwrCache {
	clientTacticsMu.Lock()
	defer clientTacticsMu.Unlock()
	cache, ok := clientTacticsCache[c]
	if !ok {
		cache = newTacticsSwrCache()
		clientTacticsCache[c] = cache
	}
	return cache
}

// SetTacticsURLs overrides site and core ESPN API base URLs (used in tests).
func (c *Client) SetTacticsURLs(siteBaseURL, coreBaseURL string) {
	c.baseURL = strings.TrimRight(siteBaseURL, "/")
	clientTacticsMu.Lock()
	clientCoreURLs[c] = strings.TrimRight(coreBaseURL, "/")
	clientTacticsMu.Unlock()
}

func (c *Client) getCoreBaseURL() string {
	clientTacticsMu.Lock()
	defer clientTacticsMu.Unlock()
	if u := clientCoreURLs[c]; u != "" {
		return u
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
	ttl := 24 * time.Hour
	if isLive {
		ttl = 30 * time.Second
	} else if raw.Status == "SCHEDULED" || raw.Status == "TIMED" {
		ttl = 5 * time.Minute
	}
	cache.put(matchID, raw, ttl, now)
	return raw, nil
}

func (c *Client) resolveSlug(compCode, compSlug string) string {
	if s := strings.TrimSpace(compSlug); s != "" {
		return s
	}
	if comp, ok := c.competitions[strings.ToUpper(strings.TrimSpace(compCode))]; ok {
		return comp.Slug
	}
	return "eng.1"
}

func (c *Client) fetchSummaryDoc(ctx context.Context, slug string, matchID int64) (*rawEspnSummaryDoc, error) {
	reqCtx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	url := fmt.Sprintf("%s/%s/summary?event=%d", strings.TrimRight(c.baseURL, "/"), slug, matchID)
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "FootballClips-Go/1.0 (Zero-Quota ESPN Engine)")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("summary http %d", resp.StatusCode)
	}
	var doc rawEspnSummaryDoc
	if err := json.NewDecoder(resp.Body).Decode(&doc); err != nil {
		return nil, err
	}
	return &doc, nil
}

func (c *Client) fetchCorePlaysPages(ctx context.Context, slug string, matchID int64) []rawCorePlayItem {
	reqCtx, cancel := context.WithTimeout(ctx, 12*time.Second)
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
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, nil
	}
	var doc rawCorePlaysPage
	if err := json.NewDecoder(resp.Body).Decode(&doc); err != nil {
		return nil, err
	}
	_ = strconv.Itoa(doc.PageIndex)
	return &doc, nil
}
