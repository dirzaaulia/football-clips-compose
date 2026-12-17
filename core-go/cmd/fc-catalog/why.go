package main

import (
	"context"
	"fmt"
	"slices"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// why names the filter that keeps a linked video out of the match candidates.
func (r *report) why(ctx context.Context, m domain.Match, channels []string) string {
	v, err := r.repo.CatalogVideo(ctx, *m.HighlightVideoID)
	if err != nil || v.ChannelID == nil || v.PublishedAt == nil {
		return "unknown"
	}
	switch after := v.PublishedAt.Sub(m.UTCDate); {
	case !slices.Contains(channels, *v.ChannelID):
		return "channel_not_assigned " + v.ChannelHandle
	case after < 0 || after > 14*24*60*60*1e9:
		return fmt.Sprintf("outside_window %s", after)
	case !domain.TeamMatchesTitle(v.Title, m.HomeTeamName):
		return "home_name"
	case !domain.TeamMatchesTitle(v.Title, m.AwayTeamName):
		return "away_name"
	case len(r.yt.FilterCandidates([]domain.VideoCandidate{v}, m)) == 0:
		return "discovery_filter after " + fmt.Sprint(after.Round(1e9))
	}
	return "unknown"
}
