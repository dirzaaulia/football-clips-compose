package main

import (
	"context"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// filterBackfillValid enforces official whitelist, metadata enrichment, Shorts rejection,
// CheckLinkedVideo invariants, and 1 video_id = 1 match before any backfill write.
func filterBackfillValid(
	ctx context.Context,
	r *auditRunner,
	m domain.Match,
	cands []domain.VideoCandidate,
) []domain.VideoCandidate {
	out := make([]domain.VideoCandidate, 0, len(cands))
	for _, c := range cands {
		if !c.DetailsEnriched || c.DurationSeconds <= 0 || c.IsShort || c.Tier <= 0 {
			continue
		}
		if dup, err := r.repo.IsVideoLinkedToOtherMatch(ctx, c.VideoID, m.ID); err != nil || dup {
			continue
		}
		lv := domain.LinkedVideo{
			VideoID:         c.VideoID,
			Title:           c.Title,
			Official:        c.Tier > 0,
			PublishedAt:     c.PublishedAt,
			DurationSeconds: c.DurationSeconds,
			Tier:            c.Tier,
			ChannelHandle:   c.ChannelHandle,
			HasKeyword:      c.HasKeyword,
			IsShort:         c.IsShort,
			Verdict:         c.Verdict,
		}
		if len(domain.CheckLinkedVideo(m, lv)) > 0 {
			continue
		}
		out = append(out, c)
	}
	return out
}
