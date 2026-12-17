package domain

import "time"

// HighlightPushWindow is how long after kickoff a highlight is still news worth a push.
const HighlightPushWindow = 48 * time.Hour

// IsHighlightPushFresh reports whether the match is recent enough to announce its highlight.
func IsHighlightPushFresh(m Match, now time.Time) bool {
	return !m.UTCDate.IsZero() && now.Sub(m.UTCDate) <= HighlightPushWindow
}
