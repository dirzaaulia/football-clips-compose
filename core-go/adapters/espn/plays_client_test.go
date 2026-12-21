package espn

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestFetchRawTacticsPaginatedCoreAndFallback(t *testing.T) {
	siteHits := 0
	coreHits := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case strings.Contains(r.URL.Path, "/summary"):
			siteHits++
			_, _ = w.Write([]byte(`{
				"header":{"competitions":[{"status":{"type":{"state":"post"}},"competitors":[
					{"homeAway":"home","score":"2","team":{"id":"359","displayName":"Arsenal","abbreviation":"ARS","color":"EF0107"}},
					{"homeAway":"away","score":"1","team":{"id":"363","displayName":"Chelsea","abbreviation":"CHE","color":"034694"}}
				]}]},
				"rosters":[{"homeAway":"home","formation":"4-3-3","roster":[{"starter":true,"jersey":"7","athlete":{"id":"99","displayName":"Bukayo Saka"},"position":{"abbreviation":"RW"}}]}],
				"boxscore":{"teams":[
					{"homeAway":"away","team":{"id":"363"},"statistics":[{"name":"totalShots","label":"Shots","displayValue":"7"}]},
					{"homeAway":"home","team":{"id":"359"},"statistics":[{"name":"totalShots","label":"Shots","displayValue":"14"}]}
				]}
			}`))
		case strings.Contains(r.URL.Path, "/plays"):
			coreHits++
			if strings.Contains(r.URL.Path, "/idn.1/") {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			_, _ = w.Write([]byte(`{
				"count":1,"pageIndex":1,"pageCount":1,
				"items":[{"id":"pl1","sequenceNumber":"10","text":"Goal Saka","scoringPlay":true,"fieldPositionX":89.5,"fieldPositionY":42.1,"period":{"number":2},"clock":{"displayValue":"67'"},"type":{"type":"goal","text":"Goal"},"team":{"$ref":"http://api/teams/359?lang=en"},"participants":[{"athlete":{"$ref":"http://api/athletes/99"}}]}]
			}`))
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	}))
	defer srv.Close()

	client := NewClient()
	client.SetTacticsURLs(srv.URL, srv.URL)

	raw, err := client.FetchRawTactics(context.Background(), 401879255, "PL", "", false, nil)
	if err != nil {
		t.Fatalf("FetchRawTactics failed: %v", err)
	}
	if len(raw.Plays) != 1 || raw.Plays[0].PlayerName != "Bukayo Saka" || raw.Plays[0].Side != "home" {
		t.Fatalf("expected resolved Saka home play, got %+v", raw.Plays)
	}
	if raw.TeamStats[0].HomeDisplay != "14" || raw.TeamStats[0].AwayDisplay != "7" {
		t.Fatalf("expected homeAway-aligned boxscore stats, got %+v", raw.TeamStats)
	}

	// Second call hits SWR cache cleanly without extra HTTP hits.
	_, err = client.FetchRawTactics(context.Background(), 401879255, "PL", "", false, nil)
	if err != nil || siteHits != 1 || coreHits != 1 {
		t.Fatalf("expected cached hit with siteHits=1 coreHits=1, got site=%d core=%d err=%v", siteHits, coreHits, err)
	}

	// Non-Opta league returns 404 on core plays -> graceful boxscore fallback without error.
	rawIdn, err := client.FetchRawTactics(context.Background(), 401888999, "IDN", "idn.1", false, nil)
	if err != nil || len(rawIdn.TeamStats) == 0 || len(rawIdn.Plays) != 0 {
		t.Fatalf("expected graceful non-Opta fallback, got lenStats=%d err=%v", len(rawIdn.TeamStats), err)
	}
}

func TestFetchRawTacticsKeyEventsOnlyGrounding(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.Contains(r.URL.Path, "/summary") {
			_, _ = w.Write([]byte(`{
				"header":{"competitions":[{"status":{"type":{"state":"post"}},"competitors":[
					{"homeAway":"home","score":"1","team":{"id":"1","displayName":"Home FC","abbreviation":"HOM"}},
					{"homeAway":"away","score":"0","team":{"id":"2","displayName":"Away FC","abbreviation":"AWY"}}
				]}]},
				"boxscore":{"teams":[
					{"homeAway":"home","team":{"id":"1"},"statistics":[{"name":"possessionPct","label":"Possession","displayValue":"55%"}]},
					{"homeAway":"away","team":{"id":"2"},"statistics":[{"name":"possessionPct","label":"Possession","displayValue":"45%"}]}
				]},
				"keyEvents":[
					{"id":"ke1","text":"Goal by Alice","scoringPlay":true,"period":{"number":1},"clock":{"displayValue":"34'"},"type":{"type":"goal","text":"Goal"},"team":{"id":"1","displayName":"Home FC"},"participants":[{"athlete":{"id":"10","displayName":"Alice"}}]},
					{"id":"ke2","text":"Yellow Card Bob","period":{"number":2},"clock":{"displayValue":"72'"},"type":{"type":"yellow-card","text":"Yellow Card"},"team":{"id":"2","displayName":"Away FC"},"participants":[{"athlete":{"id":"20","displayName":"Bob"}}]}
				]
			}`))
			return
		}
		w.WriteHeader(http.StatusNotFound)
	}))
	defer srv.Close()

	client := NewClient()
	client.SetTacticsURLs(srv.URL, srv.URL)
	hs, as := 1, 0
	m := domain.Match{ID: 555, CompetitionID: "SA", CompetitionName: "Serie A", HomeTeamName: "Home FC", AwayTeamName: "Away FC", HomeScore: &hs, AwayScore: &as, UTCDate: time.Date(2026, 12, 20, 15, 0, 0, 0, time.UTC)}
	raw, err := client.FetchRawTactics(context.Background(), 555, "SA", "", false, &m)
	if err != nil {
		t.Fatalf("FetchRawTactics failed: %v", err)
	}
	tactics := domain.BuildMatchTactics(*raw, m.UTCDate)
	facts := domain.BuildMatchFactSheet(m, tactics)
	if !facts.IsGrounded() || len(facts.Goals) != 1 || facts.Goals[0].Player != "Alice" || len(facts.Cards) != 1 {
		t.Fatalf("expected grounded fact sheet from keyEvents only, got %+v", facts)
	}
}
