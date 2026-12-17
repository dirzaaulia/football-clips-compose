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
)

const (
	defaultSiteBaseURL  = "https://site.web.api.espn.com/apis/site/v2/sports/soccer"
	fallbackSiteBaseURL = "https://site.api.espn.com/apis/site/v2/sports/soccer"
	defaultStandBaseURL = "https://site.web.api.espn.com/apis/v2/sports/soccer"
	fallbackStandURL    = "https://site.api.espn.com/apis/v2/sports/soccer"
	hostCooldown        = 5 * time.Minute
)

type hostHealthState struct {
	failures int
	openTill time.Time
}

type hostBreaker struct {
	mu    sync.RWMutex
	hosts map[string]hostHealthState
}

func newHostBreaker() *hostBreaker {
	return &hostBreaker{hosts: make(map[string]hostHealthState)}
}

func (b *hostBreaker) isOpen(base string) bool {
	b.mu.RLock()
	defer b.mu.RUnlock()
	st, ok := b.hosts[base]
	return ok && time.Now().Before(st.openTill)
}

func (b *hostBreaker) recordSuccess(base string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	delete(b.hosts, base)
}

func (b *hostBreaker) recordFailure(base string, statusCode int) {
	if statusCode != 0 && statusCode != http.StatusForbidden && statusCode != http.StatusTooManyRequests && statusCode < 500 {
		return
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	st := b.hosts[base]
	st.failures++
	if st.failures >= 2 {
		st.openTill = time.Now().Add(hostCooldown)
	}
	b.hosts[base] = st
}

func (b *hostBreaker) orderedHosts(primary, secondary string) []string {
	if secondary == "" || secondary == primary {
		return []string{primary}
	}
	if b.isOpen(primary) && !b.isOpen(secondary) {
		return []string{secondary, primary}
	}
	return []string{primary, secondary}
}

// shouldFailoverStatus reports whether the next host (and finally the core API)
// should be tried. HTTP 400 is included so a request shape the site API rejects
// still falls through to the core API instead of failing the whole cycle. It does
// not open the host circuit breaker (see recordFailure).
func shouldFailoverStatus(code int) bool {
	return code == http.StatusBadRequest || code == http.StatusForbidden ||
		code == http.StatusTooManyRequests || code >= 500
}

func (c *Client) fetchCoreFallbackMatches(
	ctx context.Context,
	code string,
	info domain.CompetitionFeed,
	dateStr string,
) ([]domain.Match, error) {
	u := fmt.Sprintf("%s/%s/events?limit=50", c.coreBaseURL, info.Slug)
	if dateStr != "" {
		u = fmt.Sprintf("%s&dates=%s", u, dateStr)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "FootballClips-Go/1.0")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("core events status %d for %s", resp.StatusCode, info.Slug)
	}

	var list struct {
		Items []struct {
			Ref string `json:"$ref"`
		} `json:"items"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&list); err != nil {
		return nil, err
	}

	var results []domain.Match
	for _, it := range list.Items {
		ref := strings.Replace(it.Ref, "http://", "https://", 1)
		if ref == "" {
			continue
		}
		evReq, err := http.NewRequestWithContext(ctx, http.MethodGet, ref, nil)
		if err != nil {
			continue
		}
		evReq.Header.Set("User-Agent", "FootballClips-Go/1.0")
		evResp, err := c.httpClient.Do(evReq)
		if err != nil {
			continue
		}
		var ev RawEvent
		if evResp.StatusCode == http.StatusOK && json.NewDecoder(evResp.Body).Decode(&ev) == nil {
			if m, err := ParseEvent(ev, code, info.Name); err == nil && m != nil {
				results = append(results, *m)
			}
		}
		_ = evResp.Body.Close()
	}
	return results, nil
}

// FetchMatchSummary fetches live status and display clock for an event with host failover.
func (c *Client) FetchMatchSummary(ctx context.Context, eventID int64, competitionCode string) (*domain.MatchSummary, error) {
	info, ok := domain.Feed(competitionCode)
	slug := "eng.1"
	if ok {
		slug = info.Slug
	}
	var lastErr error
	for _, base := range c.breaker.orderedHosts(c.baseURL, c.fallbackBaseURL) {
		u := fmt.Sprintf("%s/%s/summary?event=%d", base, slug, eventID)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return nil, fmt.Errorf("create req summary: %w", err)
		}
		req.Header.Set("User-Agent", "FootballClips-Go/1.0")
		resp, err := c.httpClient.Do(req)
		if err != nil {
			lastErr = fmt.Errorf("fetch summary %d: %w", eventID, err)
			continue
		}
		if resp.StatusCode != http.StatusOK {
			status := resp.StatusCode
			_ = resp.Body.Close()
			c.breaker.recordFailure(base, status)
			lastErr = fmt.Errorf("summary status %d for event %d", status, eventID)
			if !shouldFailoverStatus(status) {
				return nil, lastErr
			}
			continue
		}
		summary, decErr := decodeMatchSummary(resp, eventID, competitionCode)
		if decErr != nil {
			return nil, decErr
		}
		c.breaker.recordSuccess(base)
		return summary, nil
	}
	return nil, lastErr
}

// rawSummaryEnvelope is the subset of the ESPN summary payload used for live status.
type rawSummaryEnvelope struct {
	Header struct {
		Competitions []struct {
			Competitors []RawCompetitor `json:"competitors"`
			Status      struct {
				DisplayClock string `json:"displayClock"`
				Type         struct {
					State  string `json:"state"`
					Detail string `json:"detail"`
				} `json:"type"`
			} `json:"status"`
		} `json:"competitions"`
	} `json:"header"`
}

func decodeMatchSummary(resp *http.Response, eventID int64, competitionCode string) (*domain.MatchSummary, error) {
	defer func() { _ = resp.Body.Close() }()
	var raw rawSummaryEnvelope
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, fmt.Errorf("decode summary: %w", err)
	}
	summary := &domain.MatchSummary{EventID: eventID, CompetitionCode: competitionCode}
	if len(raw.Header.Competitions) > 0 {
		comp := raw.Header.Competitions[0]
		summary.DisplayClock = comp.Status.DisplayClock
		summary.Status = NormalizeStatus(comp.Status.Type.State, comp.Status.Type.Detail)
		populateSummaryScores(summary, comp.Competitors)
	}
	return summary, nil
}

func populateSummaryScores(summary *domain.MatchSummary, competitors []RawCompetitor) {
	for _, comp := range competitors {
		score := parseOptionalInt(comp.Score)
		pen := parseOptionalInt(comp.ShootoutScore)
		if comp.HomeAway == "home" {
			summary.HomeScore = score
			summary.HomePenalties = pen
		} else {
			summary.AwayScore = score
			summary.AwayPenalties = pen
		}
	}
}

func parseOptionalInt(raw *string) *int {
	if raw == nil {
		return nil
	}
	val, err := strconv.Atoi(*raw)
	if err != nil {
		return nil
	}
	return &val
}
