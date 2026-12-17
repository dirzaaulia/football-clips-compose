package main

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// junkLinks returns the linked videos whose titles are no longer accepted as match highlights.
func (r *report) junkLinks(ctx context.Context, m domain.Match) []string {
	var bad []string
	for _, id := range []*string{m.HighlightVideoID, m.BackupHighlightVideoID} {
		if id == nil || *id == "" {
			continue
		}
		title, err := r.repo.CatalogTitle(ctx, *id)
		if err != nil || title == "" || !domain.IsNonFootballTitle(title) {
			continue
		}
		fmt.Printf("JUNK %s %d %s | %s\n", m.CompetitionID, m.ID, *id, title)
		bad = append(bad, *id)
	}
	return bad
}

// replaceJunk unlinks the junk videos and searches the match again, without any push.
func (r *report) replaceJunk(ctx context.Context, m domain.Match, bad []string) {
	trace, err := r.uc.ResyncMatch(ctx, m, bad)
	if err != nil {
		fmt.Printf("REPLACE_FAILED %d %v\n", m.ID, err)
		return
	}
	fmt.Printf("REPLACED %d %s\n", m.ID, trace.Outcome)
}
