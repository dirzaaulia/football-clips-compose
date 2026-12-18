package domain

import "time"

// VideoVerdict is what a video-watching model concluded about one upload for one match.
type VideoVerdict struct {
	Kind       string
	GoalsShown int
	Confidence float64
	Reason     string
	Model      string
	At         time.Time
}

// Verdict kinds besides VerdictFullHighlight.
const (
	VerdictSingleClip = "single_clip"
	VerdictPress      = "press"
)

// FinalKind turns the model answer into the kind the gate uses. A "full highlight" that shows at most one goal in a
// match with two or more goals is a clip, whatever the model said.
func (v VideoVerdict) FinalKind(m Match) string {
	if v.Kind != VerdictFullHighlight {
		return v.Kind
	}
	if total := goalTotal(m); total >= 2 && v.GoalsShown <= 1 {
		return VerdictSingleClip
	}
	return v.Kind
}

func goalTotal(m Match) int {
	if m.HomeScore == nil || m.AwayScore == nil {
		return 0
	}
	return *m.HomeScore + *m.AwayScore
}

// NeedsVerdict reports whether the deterministic rules cannot decide on a candidate: a club upload without a
// highlight word, or a very short non-Short video. Only these are sent to a video-watching model.
func NeedsVerdict(m Match, c VideoCandidate) bool {
	if c.Verdict != "" || c.IsShort || c.DurationSeconds <= 0 {
		return false
	}
	if c.DurationSeconds < 45 {
		return false // rejected by the duration rule, no need to watch it
	}
	if c.DurationSeconds < MinHighlightSeconds {
		return true
	}
	v := LinkedVideo{
		VideoID: c.VideoID, Title: c.Title, DurationSeconds: c.DurationSeconds,
		ChannelHandle: c.ChannelHandle, HasKeyword: c.HasKeyword,
	}
	return !hasEvidence(m, v) && IsClubChannelFor(m, c.ChannelHandle)
}
