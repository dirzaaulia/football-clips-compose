package espn

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type standingsPayload struct {
	Children []struct {
		Standings struct {
			Entries []rawStandingEntry `json:"entries"`
		} `json:"standings"`
	} `json:"children"`
	Standings []struct {
		Entries []rawStandingEntry `json:"entries"`
	} `json:"standings"`
}

type rawStandingEntry struct {
	Team struct {
		ID               string `json:"id"`
		DisplayName      string `json:"displayName"`
		ShortDisplayName string `json:"shortDisplayName"`
		Logos            []struct {
			HREF string `json:"href"`
		} `json:"logos"`
	} `json:"team"`
	Stats []struct {
		Name        string  `json:"name"`
		Value       float64 `json:"value"`
		DisplayName string  `json:"displayName"`
		Summary     string  `json:"summary"`
	} `json:"stats"`
}

// FetchStandings downloads and parses the league table for a given competition code.
func (c *Client) FetchStandings(ctx context.Context, compCode string, season int) ([]domain.StandingEntry, error) {
	comp, ok := defaultCompetitions[compCode]
	if !ok {
		return nil, fmt.Errorf("unknown competition code: %s", compCode)
	}
	activeSeason := domain.ActiveSeason(time.Now().UTC())
	if season == 0 {
		season = activeSeason
	}
	payload, err := c.fetchStandingsPayload(ctx, compCode, comp.Slug, season, activeSeason)
	if err != nil {
		return nil, err
	}
	rawEntries := extractRawStandingEntries(payload)
	now := time.Now().UTC()
	entries := make([]domain.StandingEntry, 0, len(rawEntries))
	for _, it := range rawEntries {
		if entry, valid := mapStandingEntry(it, compCode, season, activeSeason, now); valid {
			entries = append(entries, entry)
		}
	}
	return entries, nil
}

func (c *Client) fetchStandingsPayload(ctx context.Context, compCode, slug string, season, activeSeason int) (standingsPayload, error) {
	var lastErr error
	for _, base := range c.breaker.orderedHosts(defaultStandBaseURL, fallbackStandURL) {
		url := fmt.Sprintf("%s/%s/standings", base, slug)
		if season > 0 && season != activeSeason {
			url = fmt.Sprintf("%s?season=%d", url, season)
		}
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
		if err != nil {
			return standingsPayload{}, fmt.Errorf("create standings req %s: %w", compCode, err)
		}
		req.Header.Set("User-Agent", "FootballClips-Go/1.0 (Zero-Quota ESPN Engine)")
		resp, err := c.httpClient.Do(req)
		if err != nil {
			lastErr = fmt.Errorf("fetch standings %s: %w", compCode, err)
			continue
		}
		if resp.StatusCode != http.StatusOK {
			status := resp.StatusCode
			resp.Body.Close()
			c.breaker.recordFailure(base, status)
			lastErr = fmt.Errorf("standings http status %d for %s", status, compCode)
			if !shouldFailoverStatus(status) {
				return standingsPayload{}, lastErr
			}
			continue
		}
		var payload standingsPayload
		decErr := json.NewDecoder(resp.Body).Decode(&payload)
		resp.Body.Close()
		if decErr != nil {
			return standingsPayload{}, fmt.Errorf("decode standings %s: %w", compCode, decErr)
		}
		c.breaker.recordSuccess(base)
		return payload, nil
	}
	return standingsPayload{}, lastErr
}

func extractRawStandingEntries(payload standingsPayload) []rawStandingEntry {
	var rawEntries []rawStandingEntry
	if len(payload.Children) > 0 {
		for _, child := range payload.Children {
			rawEntries = append(rawEntries, child.Standings.Entries...)
		}
		return rawEntries
	}
	if len(payload.Standings) > 0 {
		return payload.Standings[0].Entries
	}
	return nil
}

func mapStandingEntry(it rawStandingEntry, compCode string, season, activeSeason int, now time.Time) (domain.StandingEntry, bool) {
	teamID, _ := strconv.ParseInt(it.Team.ID, 10, 64)
	if teamID == 0 {
		return domain.StandingEntry{}, false
	}
	stats := make(map[string]float64, len(it.Stats))
	var formStr *string
	for _, s := range it.Stats {
		stats[s.Name] = s.Value
		if s.Name == "overall" && s.Summary != "" {
			summary := s.Summary
			formStr = &summary
		}
	}
	rowID := fmt.Sprintf("%s_%d", compCode, teamID)
	if season != activeSeason {
		rowID = fmt.Sprintf("%s_%d_%d", compCode, season, teamID)
	}
	return buildStandingRow(it, stats, formStr, rowID, compCode, teamID, season, now), true
}

func buildStandingRow(
	it rawStandingEntry, stats map[string]float64, formStr *string,
	rowID, compCode string, teamID int64, season int, now time.Time,
) domain.StandingEntry {
	var crest, shortName *string
	if len(it.Team.Logos) > 0 && it.Team.Logos[0].HREF != "" {
		c := it.Team.Logos[0].HREF
		crest = &c
	}
	if it.Team.ShortDisplayName != "" {
		sn := it.Team.ShortDisplayName
		shortName = &sn
	}
	return domain.StandingEntry{
		ID: rowID, CompetitionCode: compCode, Position: int(stats["rank"]), TeamID: teamID,
		TeamName: it.Team.DisplayName, TeamShortName: shortName, CrestURL: crest,
		PlayedGames: int(stats["gamesPlayed"]), Won: int(stats["wins"]), Draw: int(stats["ties"]),
		Lost: int(stats["losses"]), Points: int(stats["points"]), GoalsFor: int(stats["pointsFor"]),
		GoalsAgainst: int(stats["pointsAgainst"]), GoalDifference: int(stats["pointDifferential"]),
		Season: season, Form: formStr, UpdatedAt: now,
	}
}
