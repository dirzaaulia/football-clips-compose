package domain

import (
	"sort"
	"time"
)

const (
	// MaxHighlightSweeps caps upgrade sweeps once a match is old enough.
	MaxHighlightSweeps = 8
	sweepGracePeriod   = 72 * time.Hour
	pairTargetPct      = 99.0
)

// SweepCapReached reports whether a linked match used up its upgrade sweeps. Matches younger than 72h
// or inside the running and previous week are never capped, so late official uploads are still picked up.
func SweepCapReached(m Match, now time.Time) bool {
	if m.RegionInfo == nil || m.RegionInfo.SweepCount < MaxHighlightSweeps {
		return false
	}
	return now.Sub(m.UTCDate) >= sweepGracePeriod && !IsPriorityWeek(m.UTCDate, now)
}

// MeetsPairTarget reports whether primary plus backup reach the worldwide target with an embeddable video.
func MeetsPairTarget(m Match) bool {
	if !hasPrimary(m) || m.RegionInfo == nil {
		return false
	}
	return CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo) >= pairTargetPct &&
		(isEmbeddableRegion(m.RegionInfo) || isEmbeddableRegion(m.BackupRegionInfo))
}

func hasPrimary(m Match) bool {
	return m.HighlightVideoID != nil && *m.HighlightVideoID != ""
}

func isEmbeddableRegion(r *RegionInfo) bool {
	return r != nil && r.Embeddable != nil && *r.Embeddable
}

// IsHighlightDue is the single queue rule: the match still needs work and its cooldown expired.
func IsHighlightDue(m Match, now time.Time) bool {
	if !m.NeedsHighlight(now) || MeetsPairTarget(m) {
		return false
	}
	due, _ := ShouldCheckYouTubeForMatch(m, now)
	return due
}

// SelectDueHighlights keeps the due matches, newest week first, then by how much each one is missing.
func SelectDueHighlights(matches []Match, now time.Time, limit int) []Match {
	due := make([]Match, 0, len(matches))
	for _, m := range matches {
		if IsHighlightDue(m, now) {
			due = append(due, m)
		}
	}
	sort.SliceStable(due, func(i, j int) bool { return queuedBefore(due[i], due[j]) })
	if limit > 0 && len(due) > limit {
		due = due[:limit]
	}
	return due
}

func queuedBefore(a, b Match) bool {
	if wa, wb := WeekOf(a.UTCDate).Rank(), WeekOf(b.UTCDate).Rank(); wa != wb {
		return wa > wb
	}
	if ga, gb := deficitGroup(a), deficitGroup(b); ga != gb {
		return ga < gb
	}
	if ca, cb := lastCheckOf(a), lastCheckOf(b); !ca.Equal(cb) {
		return ca.Before(cb)
	}
	return a.UTCDate.After(b.UTCDate)
}

// deficitGroup ranks missing links first, then country gaps, then embed or authority upgrades.
func deficitGroup(m Match) int {
	switch {
	case !hasPrimary(m):
		return 0
	case CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo) < pairTargetPct:
		return 1
	default:
		return 2
	}
}

func lastCheckOf(m Match) time.Time {
	if m.LastYouTubeCheck == nil {
		return time.Time{}
	}
	return *m.LastYouTubeCheck
}

// WeekCoverage counts how many finished matches of one week reached the pair target.
type WeekCoverage struct {
	Week    WeekOfMonth
	Met     int
	Pending int
}

// PriorityWeekCoverage summarizes the running and previous week, newest first.
func PriorityWeekCoverage(matches []Match, now time.Time) []WeekCoverage {
	byWeek := map[WeekOfMonth]*WeekCoverage{}
	for _, m := range matches {
		if !m.IsFinished() || !IsPriorityWeek(m.UTCDate, now) {
			continue
		}
		week := WeekOf(m.UTCDate)
		if byWeek[week] == nil {
			byWeek[week] = &WeekCoverage{Week: week}
		}
		if MeetsPairTarget(m) {
			byWeek[week].Met++
		} else {
			byWeek[week].Pending++
		}
	}
	out := make([]WeekCoverage, 0, len(byWeek))
	for _, c := range byWeek {
		out = append(out, *c)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Week.Rank() > out[j].Week.Rank() })
	return out
}
