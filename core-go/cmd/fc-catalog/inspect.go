package main

import (
	"context"
	"fmt"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

// inspect prints what the catalog offers for one match and the best pair it could form.
func (r *report) inspect(ctx context.Context, m domain.Match) {
	channels, err := r.repo.GetMatchChannels(ctx, m)
	if err != nil {
		fmt.Println("channels:", err)
		return
	}
	cataloged := r.uc.CatalogCandidates(ctx, m, channels)
	enriched, err := r.yt.EnrichCandidateDetails(ctx, cataloged)
	if err != nil {
		fmt.Println("enrich:", err)
		return
	}
	fmt.Printf("channels=%d cataloged=%d enriched=%d\n", len(channels), len(cataloged), len(enriched))
	for _, c := range enriched {
		fmt.Printf("%s | tier=%d embed=%t dur=%d allowed=%d blocked=%s | %s | %s\n",
			c.VideoID, c.Tier, c.IsEmbeddable, c.DurationSeconds, len(c.AllowedCountries),
			strings.Join(c.BlockedCountries[:min(len(c.BlockedCountries), 8)], ","), c.ChannelHandle, c.Title)
	}
	eligible := usecases.EligibleCandidates(m, enriched, "PRIMARY")
	fmt.Printf("eligible=%d\n", len(eligible))
	if pair, ok := domain.BestPair(eligible); ok {
		backup := ""
		if pair.Backup != nil {
			backup = pair.Backup.VideoID
		}
		fmt.Printf("best primary=%s backup=%s coverage=%.2f\n", pair.Primary.VideoID, backup, pair.CoveragePct)
	}
	if !r.apply {
		return
	}
	trace, err := r.uc.ResyncMatch(ctx, m, nil)
	if trace != nil {
		fmt.Printf("resync outcome=%s reason=%s err=%v\n", trace.Outcome, trace.Reason, err)
	}
}
