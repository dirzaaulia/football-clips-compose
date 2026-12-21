package espn

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// Client implements ports.ScoreProvider against the ESPN Soccer API.
type Client struct {
	baseURL         string
	fallbackBaseURL string
	coreBaseURL     string
	httpClient      *http.Client
	backoffMu       sync.RWMutex
	leagueBackoff   map[string]time.Time
	breaker         *hostBreaker
	tacticsMu       sync.RWMutex
	tacticsCache    *tacticsSwrCache
}

// NewClient returns a new ESPN API client with multi-host failover and connection limits.
func NewClient() *Client {
	return &Client{
		baseURL:         defaultSiteBaseURL,
		fallbackBaseURL: fallbackSiteBaseURL,
		coreBaseURL:     defaultCoreBaseURL,
		httpClient:      &http.Client{Timeout: 15 * time.Second},
		leagueBackoff:   make(map[string]time.Time),
		breaker:         newHostBreaker(),
		tacticsCache:    newTacticsSwrCache(),
	}
}

var (
	_ ports.ScoreProvider     = (*Client)(nil)
	_ ports.StandingsProvider = (*Client)(nil)
)

func (c *Client) isBackedOff(slug string) bool {
	c.backoffMu.RLock()
	defer c.backoffMu.RUnlock()
	expiry, exists := c.leagueBackoff[slug]
	return exists && time.Now().Before(expiry)
}

func (c *Client) setBackoff(slug string, d time.Duration) {
	c.backoffMu.Lock()
	defer c.backoffMu.Unlock()
	c.leagueBackoff[slug] = time.Now().Add(d)
}

// maxScoreboardDays caps how many single-day requests one range expands into.
const maxScoreboardDays = 7

// buildDateList expands an inclusive date range into one YYYYMMDD value per day.
// ESPN rejects "dates=YYYYMMDD-YYYYMMDD" ranges with HTTP 400, so every day is
// requested on its own. An empty or invalid range yields the provider default.
func buildDateList(dateFrom, dateTo string) []string {
	if dateFrom == "" || dateTo == "" {
		return []string{""}
	}
	t1, err1 := time.Parse("2006-01-02", dateFrom)
	t2, err2 := time.Parse("2006-01-02", dateTo)
	if err1 != nil || err2 != nil || t1.After(t2) {
		return []string{""}
	}
	var days []string
	for d := t1; !d.After(t2) && len(days) < maxScoreboardDays; d = d.AddDate(0, 0, 1) {
		days = append(days, d.Format("20060102"))
	}
	return days
}

// scoreboardCollector aggregates concurrent per-league scoreboard results.
type scoreboardCollector struct {
	mu                sync.Mutex
	matches           []domain.Match
	succeeded, failed int
	lastErr           error
}

func (a *scoreboardCollector) add(matches []domain.Match, err error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if err != nil {
		a.failed++
		a.lastErr = err
		return
	}
	a.succeeded++
	a.matches = append(a.matches, matches...)
}

// FetchScoreboard fetches matches across targeted competitions within the date range.
func (c *Client) FetchScoreboard(ctx context.Context, compCodes []string, dateFrom, dateTo string) ([]domain.Match, error) {
	agg := &scoreboardCollector{}
	dates := buildDateList(dateFrom, dateTo)
	sem := make(chan struct{}, 6)
	var wg sync.WaitGroup

	for _, code := range compCodes {
		info, ok := domain.Feed(code)
		if !ok || c.isBackedOff(info.Slug) {
			continue
		}
		for _, dt := range dates {
			wg.Add(1)
			go func(leagueCode string, leagueInfo domain.CompetitionFeed, targetDate string) {
				defer wg.Done()
				select {
				case sem <- struct{}{}:
					defer func() { <-sem }()
				case <-ctx.Done():
					return
				}
				agg.add(c.fetchLeagueMatches(ctx, leagueCode, leagueInfo, targetDate))
			}(code, info, dt)
		}
	}

	wg.Wait()
	if agg.succeeded == 0 && agg.failed > 0 {
		return nil, fmt.Errorf("all %d espn scoreboard requests failed (last: %w)", agg.failed, agg.lastErr)
	}
	return dedupeScoreboardMatches(agg.matches), nil
}

func dedupeScoreboardMatches(matches []domain.Match) []domain.Match {
	byID := make(map[int64]int, len(matches))
	out := make([]domain.Match, 0, len(matches))
	for _, m := range matches {
		idx, exists := byID[m.ID]
		if !exists {
			byID[m.ID] = len(out)
			out = append(out, m)
			continue
		}
		if matchStatusRank(m.Status) > matchStatusRank(out[idx].Status) ||
			(matchStatusRank(m.Status) == matchStatusRank(out[idx].Status) && m.HomeScore != nil && out[idx].HomeScore == nil) {
			out[idx] = m
		}
	}
	return out
}

func matchStatusRank(status string) int {
	switch status {
	case "FINISHED", "AWARDED":
		return 4
	case "IN_PLAY", "PAUSED":
		return 3
	case "POSTPONED", "CANCELLED", "ABANDONED":
		return 2
	default:
		return 1
	}
}

func (c *Client) fetchLeagueMatches(ctx context.Context, code string, info domain.CompetitionFeed, dateStr string) ([]domain.Match, error) {
	c.tacticsMu.RLock()
	primaryURL, fallbackURL, coreURL := c.baseURL, c.fallbackBaseURL, c.coreBaseURL
	c.tacticsMu.RUnlock()
	hosts := c.breaker.orderedHosts(primaryURL, fallbackURL)
	var lastErr error
	rateLimited := false

	for _, base := range hosts {
		u := fmt.Sprintf("%s/%s/scoreboard", base, info.Slug)
		if dateStr != "" {
			u = fmt.Sprintf("%s/%s/scoreboard?dates=%s", base, info.Slug, dateStr)
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return nil, fmt.Errorf("create req %s: %w", info.Slug, err)
		}
		req.Header.Set("User-Agent", "FootballClips-Go/1.0")

		resp, err := c.httpClient.Do(req)
		if err != nil {
			c.breaker.recordFailure(base, 0)
			lastErr = fmt.Errorf("do req %s: %w", info.Slug, err)
			continue
		}

		if resp.StatusCode == http.StatusOK {
			results, decErr := decodeScoreboardEvents(resp, code, info)
			if decErr != nil {
				return nil, decErr
			}
			c.breaker.recordSuccess(base)
			return results, nil
		}

		status := resp.StatusCode
		_ = resp.Body.Close()
		c.breaker.recordFailure(base, status)
		if status == http.StatusTooManyRequests || status == http.StatusServiceUnavailable {
			rateLimited = true
		}
		lastErr = fmt.Errorf("espn status %d for %s on %s", status, info.Slug, base)
		if !shouldFailoverStatus(status) {
			return nil, lastErr
		}
	}

	if rateLimited {
		c.setBackoff(info.Slug, 3*time.Minute)
	}
	if coreURL != "" && !rateLimited {
		if coreMatches, err := c.fetchCoreFallbackMatches(ctx, code, info, dateStr); err == nil {
			return coreMatches, nil
		}
	}
	return nil, lastErr
}

// decodeScoreboardEvents decodes a 200 scoreboard response and parses its events.
func decodeScoreboardEvents(resp *http.Response, code string, info domain.CompetitionFeed) ([]domain.Match, error) {
	defer func() { _ = resp.Body.Close() }()
	var payload struct {
		Events []RawEvent `json:"events"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return nil, fmt.Errorf("decode scoreboard for %s: %w", info.Slug, err)
	}
	var results []domain.Match
	for _, ev := range payload.Events {
		if m, err := ParseEvent(ev, code, info.Name); err == nil && m != nil {
			results = append(results, *m)
		}
	}
	return results, nil
}
