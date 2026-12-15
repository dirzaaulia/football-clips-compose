package usecases

import (
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func setTraceLinked(trace *domain.MatchWaterfallTrace, eval *domain.CandidateEvaluation, cand domain.VideoCandidate, start time.Time) {
	trace.LinkedVideoTitle = &cand.Title
	trace.LinkedVideoID = &eval.VideoID
	trace.GlobalWatchabilityPct = cand.WatchabilityPct
	trace.Outcome = "LINKED"
	trace.DurationMs = time.Since(start).Milliseconds()
}

func buildVideoMetadata(videoID string, cand domain.VideoCandidate, role string, reg *domain.RegionInfo) domain.VideoMetadata {
	return domain.VideoMetadata{
		VideoID:           videoID,
		Title:             cand.Title,
		Channel:           cand.ChannelHandle,
		ChannelHandle:     cand.ChannelHandle,
		Source:            cand.Source,
		Role:              role,
		IsWorldwide:       !domain.HasBlockedCountries(reg),
		YouTubeRegionInfo: reg,
	}
}
