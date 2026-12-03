package youtube

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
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
	quotaStore     QuotaStore
	quotaMu        sync.Mutex
	quotaUsedToday int
	quotaDateUTC   string
	dailyLimit       int
	targetQuota      int
	ignoreAgeGuard   bool
	requireWhitelist bool
	officialMu       sync.RWMutex
	officialChannels map[string]int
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

// SetOfficialChannels configures the strict global official licensed channel whitelist (Tier 1 / Tier 2).
// When non-empty, all candidates from channels outside this map (Tier 0 pirate/unofficial) are hard-rejected.
func (c *Client) SetOfficialChannels(whitelist map[string]int) {
	c.officialMu.Lock()
	defer c.officialMu.Unlock()
	copied := make(map[string]int, len(whitelist))
	for k, v := range whitelist {
		copied[k] = v
	}
	c.officialChannels = copied
}

// RequireOfficialWhitelist enforces fail-closed behavior when official channels are not loaded.
func (c *Client) RequireOfficialWhitelist(required bool) *Client {
	c.officialMu.Lock()
	defer c.officialMu.Unlock()
	c.requireWhitelist = required
	return c
}

// IsOfficialChannel checks whether a YouTube channel ID is in the active official whitelist.
func (c *Client) IsOfficialChannel(channelID string) (int, bool) {
	c.officialMu.RLock()
	defer c.officialMu.RUnlock()
	if len(c.officialChannels) == 0 {
		return 0, !c.requireWhitelist
	}
	tier, ok := c.officialChannels[channelID]
	return tier, ok
}

// SetIgnoreAgeGuard allows historical backfill tools to run API search for older matches.
func (c *Client) SetIgnoreAgeGuard(ignore bool) {
	c.ignoreAgeGuard = ignore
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

	if apiCandidates, err := c.searchAPI(ctx, query); err != nil {
		slog.Warn("[YT_SEARCH_ERR]", slog.String("query", query), slog.String("err", err.Error()))
	} else {
		discovered = append(discovered, c.filterCandidates(apiCandidates, match)...)
	}
	if !hasExactTwoTeamMatch(discovered, match) && c.GetRemainingQuota() >= 100 {
		localKeyword := localizedHighlightKeyword(match.CompetitionID)
		localQuery := fmt.Sprintf("%s vs %s %s", homeQ, awayQ, localKeyword)
		if localCandidates, err := c.searchAPI(ctx, localQuery); err != nil {
			slog.Warn("[YT_SEARCH_ERR]", slog.String("query", localQuery), slog.String("err", err.Error()))
		} else {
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

			var vids []domain.VideoCandidate
			if c.rssClient.IsRateLimited() {
				vids, _ = c.fetchUploadsPlaylistAPI(ctx, channelID)
			} else {
				var err error
				vids, err = c.rssClient.FetchRecentVideos(ctx, channelID)
				if err != nil && !errors.Is(err, ErrChannelDead) {
					vids, _ = c.fetchUploadsPlaylistAPI(ctx, channelID)
				}
			}
			if len(vids) == 0 {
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
		if v.ChannelID != nil && *v.ChannelID != "" {
			tier, allowed := c.IsOfficialChannel(*v.ChannelID)
			if !allowed {
				continue
			}
			if tier > 0 && v.Tier == 0 {
				v.Tier = tier
			}
		} else {
			if _, allowed := c.IsOfficialChannel(""); !allowed {
				continue
			}
		}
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
