package main

import (
	"context"
	"fmt"
	"sync"

	"github.com/dirzaaulia/footballclips/core-go/adapters/espn"
	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type dayKey struct{ comp, day string }

type diff struct {
	old   domain.Match
	fresh domain.Match
}

// fetchDays reads each (competition, day) scoreboard once and returns the finished matches by id.
func fetchDays(ctx context.Context, client *espn.Client, days map[dayKey]struct{}) map[int64]domain.Match {
	out := map[int64]domain.Match{}
	var mu sync.Mutex
	var wg sync.WaitGroup
	sem := make(chan struct{}, 6)
	for k := range days {
		wg.Add(1)
		sem <- struct{}{}
		go func() {
			defer func() { <-sem; wg.Done() }()
			ms, err := client.FetchScoreboard(ctx, []string{k.comp}, k.day, k.day)
			if err != nil {
				return
			}
			mu.Lock()
			for _, m := range ms {
				if m.IsFinished() {
					out[m.ID] = m
				}
			}
			mu.Unlock()
		}()
	}
	wg.Wait()
	return out
}

func compare(stored, fresh map[int64]domain.Match) []diff {
	var out []diff
	for id, old := range stored {
		cur, ok := fresh[id]
		if !ok || cur.HomeScore == nil || cur.AwayScore == nil {
			continue
		}
		if !sameScore(old, cur) {
			out = append(out, diff{old: old, fresh: cur})
		}
	}
	return out
}

// sameScore compares the full-time score only; shootout scores are not on every scoreboard payload.
func sameScore(a, b domain.Match) bool {
	return intVal(a.HomeScore) == intVal(b.HomeScore) && intVal(a.AwayScore) == intVal(b.AwayScore)
}

func intVal(p *int) int {
	if p == nil {
		return -1
	}
	return *p
}

func toMatches(diffs []diff) []domain.Match {
	out := make([]domain.Match, 0, len(diffs))
	for _, d := range diffs {
		out = append(out, d.fresh)
	}
	return out
}

func printReport(stored, fresh int, diffs []diff) {
	fmt.Printf("stored finished=%d found on ESPN=%d score differs=%d\n", stored, fresh, len(diffs))
	for _, d := range diffs {
		fmt.Printf("%s %d %s - %s db %d-%d espn %d-%d\n", d.old.CompetitionID, d.old.ID, d.old.HomeTeamName,
			d.old.AwayTeamName, intVal(d.old.HomeScore), intVal(d.old.AwayScore), intVal(d.fresh.HomeScore), intVal(d.fresh.AwayScore))
	}
}
