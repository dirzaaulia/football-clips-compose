package youtube

import (
	"context"
	"fmt"
	"net/http"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// Client implements ports.HighlightDiscovery with RSS-first zero-quota tiered fallback.
type Client struct {
	apiKey         string
	rssClient      *RSSClient
	taxonomy       *TaxonomyRegistry
	httpClient     *http.Client
	quotaMu        sync.Mutex
	quotaUsedToday int
	quotaDateUTC   string
	dailyLimit     int
	targetQuota    int
	ignoreAgeGuard bool
}

var _ ports.HighlightDiscovery = (*Client)(nil)

// NewClient instantiates the YouTube Highlight discovery client.
func NewClient(apiKey string, rss *RSSClient, taxonomy ...*TaxonomyRegistry) *Client {
	if rss == nil {
		rss = NewRSSClient()
	}
	var tax *TaxonomyRegistry
	if len(taxonomy) > 0 && taxonomy[0] != nil {
		tax = taxonomy[0]
	} else {
		tax = NewTaxonomyRegistry(nil)
	}
	return &Client{
		apiKey:       apiKey,
		rssClient:    rss,
		taxonomy:     tax,
		httpClient:   &http.Client{Timeout: 15 * time.Second},
		quotaDateUTC: time.Now().UTC().Format("2006-01-02"),
		dailyLimit:   60000,
		targetQuota:  54000,
	}
}

// SetTaxonomy sets or updates the active taxonomy registry.
func (c *Client) SetTaxonomy(t *TaxonomyRegistry) {
	if t != nil {
		c.taxonomy = t
	}
}

// SetIgnoreAgeGuard allows historical backfill tools to run API search for older matches.
func (c *Client) SetIgnoreAgeGuard(ignore bool) {
	c.ignoreAgeGuard = ignore
}

func (c *Client) ensureCurrentQuotaDayLocked() {
	today := time.Now().UTC().Format("2006-01-02")
	if c.quotaDateUTC != today {
		c.quotaDateUTC = today
		c.quotaUsedToday = 0
	}
}

// GetQuotaUsed returns YouTube API quota units consumed on the current UTC day.
func (c *Client) GetQuotaUsed() int {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	return c.quotaUsedToday
}

// GetRemainingQuota returns available quota units for the current UTC day.
func (c *Client) GetRemainingQuota() int {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	return c.dailyLimit - c.quotaUsedToday
}

func (c *Client) recordQuota(units int) {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	c.quotaUsedToday += units
}

// DiscoverCandidates searches YouTube for highlight candidates via RSS first, then API.
func (c *Client) DiscoverCandidates(
	ctx context.Context,
	match domain.Match,
	channelIDs []string,
) ([]domain.VideoCandidate, error) {
	discovered := c.fetchRSSCandidates(ctx, match, channelIDs)
	if len(discovered) > 0 && c.apiKey != "" {
		discovered, _ = c.EnrichCandidateDetails(ctx, discovered)
	}
	if hasQualityRSSHighlight(discovered, match, c.taxonomy) {
		return discovered, nil
	}
	if !c.canRunAPISearch(match) {
		return discovered, nil
	}
	return c.runFallbackAPISearches(ctx, match, discovered), nil
}

// DiscoverRSSOnly performs zero-quota RSS discovery across official channels.
func (c *Client) DiscoverRSSOnly(
	ctx context.Context,
	match domain.Match,
	channelIDs []string,
) ([]domain.VideoCandidate, error) {
	discovered := c.fetchRSSCandidates(ctx, match, channelIDs)
	if len(discovered) > 0 && c.apiKey != "" {
		discovered, _ = c.EnrichCandidateDetails(ctx, discovered)
	}
	return discovered, nil
}

func (c *Client) canRunAPISearch(match domain.Match) bool {
	if c.apiKey == "" || c.GetRemainingQuota() < 100 {
		return false
	}
	return c.ignoreAgeGuard || time.Since(match.UTCDate).Hours() <= 336.0
}

func (c *Client) runFallbackAPISearches(
	ctx context.Context,
	match domain.Match,
	discovered []domain.VideoCandidate,
) []domain.VideoCandidate {
	homeQ := cleanQueryTeamName(match.HomeTeamName)
	awayQ := cleanQueryTeamName(match.AwayTeamName)
	query := fmt.Sprintf("%s vs %s highlights", homeQ, awayQ)

	if apiCandidates, err := c.searchAPI(ctx, query); err == nil {
		discovered = append(discovered, c.filterCandidates(apiCandidates, match)...)
	}
	if !hasExactTwoTeamMatch(discovered, match) && c.GetRemainingQuota() >= 100 {
		localKeyword := localizedHighlightKeyword(match.CompetitionID)
		localQuery := fmt.Sprintf("%s vs %s %s", homeQ, awayQ, localKeyword)
		if localCandidates, err := c.searchAPI(ctx, localQuery); err == nil {
			discovered = append(discovered, c.filterCandidates(localCandidates, match)...)
		}
	}
	return discovered
}

func (c *Client) fetchRSSCandidates(
	ctx context.Context,
	match domain.Match,
	channelIDs []string,
) []domain.VideoCandidate {
	if len(channelIDs) == 0 {
		return nil
	}
	var discovered []domain.VideoCandidate
	var wg sync.WaitGroup
	var mu sync.Mutex
	sem := make(chan struct{}, 6)

	for _, cid := range channelIDs {
		wg.Add(1)
		go func(channelID string) {
			defer wg.Done()
			sem <- struct{}{}
			defer func() { <-sem }()

			vids, err := c.rssClient.FetchRecentVideos(ctx, channelID)
			if err != nil || len(vids) == 0 {
				return
			}
			if matched := c.filterCandidates(vids, match); len(matched) > 0 {
				mu.Lock()
				discovered = append(discovered, matched...)
				mu.Unlock()
			}
		}(cid)
	}
	wg.Wait()
	return discovered
}

func (c *Client) filterCandidates(videos []domain.VideoCandidate, match domain.Match) []domain.VideoCandidate {
	homeNorm := normalizeText(match.HomeTeamName)
	awayNorm := normalizeText(match.AwayTeamName)

	var filtered []domain.VideoCandidate
	for _, v := range videos {
		if v.PublishedAt != nil && !match.UTCDate.IsZero() && v.PublishedAt.Before(match.UTCDate.Add(30*time.Minute)) {
			continue
		}
		tNorm := normalizeText(v.Title)
		if !teamMatchesTitle(tNorm, homeNorm) && !teamMatchesTitle(tNorm, awayNorm) {
			continue
		}
		if c.taxonomy != nil && c.taxonomy.Evaluate(v.Title).IsNegative {
			continue
		}
		filtered = append(filtered, v)
	}
	return filtered
}
