// Package registryseed loads the registry seed of migration 00029 for tests, so tests and production share one
// source of competition feeds and team aliases.
package registryseed

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type aliasRow struct {
	Team  string `json:"team"`
	Alias string `json:"alias"`
	Name  string `json:"name"`
}

// Load fills the domain registry from the migration seed and panics when the seed is unreadable.
func Load() {
	_, file, _, _ := runtime.Caller(0)
	path := filepath.Join(filepath.Dir(file), "..", "..", "..", "oracle", "migrations", "00029_channel_registry.sql")
	raw, err := os.ReadFile(filepath.Clean(path))
	if err != nil {
		panic(err)
	}
	var feeds []domain.CompetitionFeed
	var aliasRows, searchRows []aliasRow
	decode(string(raw), "$competitions$", &feeds)
	decode(string(raw), "$aliases$", &aliasRows)
	decode(string(raw), "$search$", &searchRows)
	aliases, search := map[string][]string{}, map[string]string{}
	for _, r := range aliasRows {
		aliases[r.Team] = append(aliases[r.Team], r.Alias)
	}
	for _, r := range searchRows {
		search[r.Team] = r.Name
	}
	for i := range feeds {
		feeds[i].Matches = true
	}
	domain.SetCompetitionFeeds(feeds)
	domain.SetTeamAliases(aliases, search)
}

func decode(sql, tag string, out any) {
	parts := strings.Split(sql, tag)
	if len(parts) < 3 {
		panic("seed block missing: " + tag)
	}
	if err := json.Unmarshal([]byte(parts[1]), out); err != nil {
		panic(err)
	}
}
