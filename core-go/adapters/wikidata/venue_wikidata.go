// Package wikidata enriches stadium metadata (capacity, city, country, year built)
// from Wikidata's CC0 public SPARQL endpoint with caching and strict fail-open timeouts.
package wikidata

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const (
	defaultEndpoint = "https://query.wikidata.org/sparql"
	cacheTTL        = 24 * time.Hour
	negativeTTL     = 6 * time.Hour
	maxCacheEntries = 512
)

type cacheItem struct {
	info      *domain.VenueInfo
	expiresAt time.Time
}

// VenueClient queries Wikidata CC0 stadium metadata on demand with fail-open caching.
type VenueClient struct {
	endpoint string
	client   *http.Client
	mu       sync.RWMutex
	cache    map[string]cacheItem
}

// NewVenueClient builds a cached Wikidata SPARQL client with a 3-second timeout.
func NewVenueClient() *VenueClient {
	return &VenueClient{
		endpoint: defaultEndpoint,
		client:   &http.Client{Timeout: 3 * time.Second},
		cache:    make(map[string]cacheItem),
	}
}

type sparqlResp struct {
	Results struct {
		Bindings []struct {
			Capacity struct {
				Value string `json:"value"`
			} `json:"capacity"`
			Inception struct {
				Value string `json:"value"`
			} `json:"inception"`
			CityLabel struct {
				Value string `json:"value"`
			} `json:"cityLabel"`
			CountryLabel struct {
				Value string `json:"value"`
			} `json:"countryLabel"`
		} `json:"bindings"`
	} `json:"results"`
}

// LookupVenue returns CC0 stadium metadata for a venue name, or nil when unavailable.
func (c *VenueClient) LookupVenue(ctx context.Context, venueName string) *domain.VenueInfo {
	key := strings.ToLower(strings.TrimSpace(venueName))
	if key == "" || len(key) > 120 {
		return nil
	}
	if hit, ok := c.getCached(key); ok {
		return hit
	}
	info := c.fetchSPARQL(ctx, strings.TrimSpace(venueName))
	ttl := cacheTTL
	if info == nil {
		ttl = negativeTTL
	}
	c.putCached(key, info, ttl)
	return info
}

func (c *VenueClient) fetchSPARQL(ctx context.Context, venueName string) *domain.VenueInfo {
	safe := strings.ReplaceAll(strings.ReplaceAll(venueName, `\`, ""), `"`, "")
	query := fmt.Sprintf(`SELECT ?capacity ?inception ?cityLabel ?countryLabel WHERE {
  ?s rdfs:label "%s"@en ; wdt:P31/wdt:P279* wd:Q483110 .
  OPTIONAL { ?s wdt:P1083 ?capacity . }
  OPTIONAL { ?s wdt:P571 ?inception . }
  OPTIONAL { ?s wdt:P131 ?city . }
  OPTIONAL { ?s wdt:P17 ?country . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
} LIMIT 1`, safe)
	reqCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(reqCtx, http.MethodGet, c.endpoint+"?format=json&query="+url.QueryEscape(query), nil)
	if err != nil {
		return nil
	}
	req.Header.Set("User-Agent", "FootballHighlightsClips/1.0 (https://dirzaaulia.com)")
	req.Header.Set("Accept", "application/sparql-results+json")
	resp, err := c.client.Do(req)
	if err != nil {
		return nil
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil
	}
	return parseSPARQLVenue(resp.Body, venueName)
}

func parseSPARQLVenue(body io.Reader, venueName string) *domain.VenueInfo {
	var parsed sparqlResp
	if err := json.NewDecoder(io.LimitReader(body, 128<<10)).Decode(&parsed); err != nil || len(parsed.Results.Bindings) == 0 {
		return nil
	}
	b := parsed.Results.Bindings[0]
	capVal, _ := strconv.Atoi(b.Capacity.Value)
	yearVal := 0
	if len(b.Inception.Value) >= 4 {
		yearVal, _ = strconv.Atoi(b.Inception.Value[:4])
	}
	return &domain.VenueInfo{
		Name: venueName, City: b.CityLabel.Value, Country: b.CountryLabel.Value,
		Capacity: capVal, YearBuilt: yearVal, Source: "Wikidata (CC0)",
	}
}

func (c *VenueClient) getCached(key string) (*domain.VenueInfo, bool) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	ent, ok := c.cache[key]
	if !ok || time.Now().UTC().After(ent.expiresAt) {
		return nil, false
	}
	return ent.info, true
}

func (c *VenueClient) putCached(key string, info *domain.VenueInfo, ttl time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.cache) >= maxCacheEntries {
		for k := range c.cache {
			delete(c.cache, k)
			if len(c.cache) < maxCacheEntries/2 {
				break
			}
		}
	}
	c.cache[key] = cacheItem{info: info, expiresAt: time.Now().UTC().Add(ttl)}
}
