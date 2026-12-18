package domain

import (
	"strings"
	"time"
)

const webSubTargetAge = 72 * time.Hour

// WebSubTargets returns the recent matches an uploaded video title is about and that still miss the target.
// Both team names and the word highlight are required, so a push never triggers unrelated searches.
func WebSubTargets(matches []Match, title string, now time.Time) []Match {
	if !strings.Contains(strings.ToLower(title), "highlight") {
		return nil
	}
	var out []Match
	for _, m := range matches {
		if now.Sub(m.UTCDate) >= webSubTargetAge || !m.NeedsHighlight(now) || MeetsCoverageTarget(m) {
			continue
		}
		if TeamMatchesTitle(title, m.HomeTeamName) && TeamMatchesTitle(title, m.AwayTeamName) {
			out = append(out, m)
		}
	}
	return out
}
