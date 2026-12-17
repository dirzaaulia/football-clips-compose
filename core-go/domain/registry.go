package domain

import (
	"sort"
	"strings"
	"sync"
)

// CompetitionFeed is one competition's score feed and highlight settings, loaded from public.competition_feeds.
type CompetitionFeed struct {
	Code      string `json:"id"`
	Slug      string `json:"slug"`
	Name      string `json:"name"`
	Type      string `json:"type"`
	Keyword   string `json:"keyword"`
	Matches   bool   `json:"matches"`
	Standings bool   `json:"standings"`
	Sort      int    `json:"sort"`
}

var (
	registryMu  sync.RWMutex
	feeds       = map[string]CompetitionFeed{}
	searchNames = map[string]string{}
)

// SetCompetitionFeeds replaces the competition registry.
func SetCompetitionFeeds(list []CompetitionFeed) {
	next := make(map[string]CompetitionFeed, len(list))
	for _, f := range list {
		next[f.Code] = f
	}
	registryMu.Lock()
	defer registryMu.Unlock()
	feeds = next
}

// Feed returns the settings of one competition.
func Feed(code string) (CompetitionFeed, bool) {
	registryMu.RLock()
	defer registryMu.RUnlock()
	f, ok := feeds[strings.ToUpper(strings.TrimSpace(code))]
	return f, ok
}

// Feeds returns all competitions in sync order.
func Feeds() []CompetitionFeed {
	registryMu.RLock()
	out := make([]CompetitionFeed, 0, len(feeds))
	for _, f := range feeds {
		out = append(out, f)
	}
	registryMu.RUnlock()
	sort.Slice(out, func(i, j int) bool {
		if out[i].Sort != out[j].Sort {
			return out[i].Sort < out[j].Sort
		}
		return out[i].Code < out[j].Code
	})
	return out
}

// FeedCodes lists the codes that are synced, or only those with standings.
func FeedCodes(standingsOnly bool) []string {
	var codes []string
	for _, f := range Feeds() {
		if (standingsOnly && f.Standings) || (!standingsOnly && f.Matches) {
			codes = append(codes, f.Code)
		}
	}
	return codes
}

// SetTeamAliases replaces the alias table (team name to the names used in video titles) and the search names.
func SetTeamAliases(aliases map[string][]string, search map[string]string) {
	next := make(map[string][]string, len(aliases))
	for team, list := range aliases {
		key := NormalizeTeamText(team)
		for _, a := range list {
			next[key] = append(next[key], NormalizeTeamText(a))
		}
	}
	names := make(map[string]string, len(search))
	for team, name := range search {
		names[NormalizeTeamText(team)] = name
	}
	aliasMu.Lock()
	teamAliasData = next
	aliasMu.Unlock()
	registryMu.Lock()
	searchNames = names
	registryMu.Unlock()
}

// SearchName returns the YouTube-friendly name of a team, when one is configured.
func SearchName(team string) (string, bool) {
	registryMu.RLock()
	defer registryMu.RUnlock()
	name, ok := searchNames[NormalizeTeamText(team)]
	return name, ok
}
