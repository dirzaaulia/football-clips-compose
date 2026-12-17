package domain

import (
	"fmt"
	"time"
)

// WeekOfMonth buckets a date the same way the telemetry hub does: days 1-7, 8-14, 15-21, 22-28, 29-end.
type WeekOfMonth struct {
	Year  int
	Month time.Month
	Week  int
}

// WeekOf returns the telemetry week of a date (UTC).
func WeekOf(t time.Time) WeekOfMonth {
	u := t.UTC()
	week := (u.Day()-1)/7 + 1
	return WeekOfMonth{Year: u.Year(), Month: u.Month(), Week: min(week, 5)}
}

// Rank orders weeks chronologically.
func (w WeekOfMonth) Rank() int {
	return w.Year*1000 + int(w.Month)*10 + w.Week
}

// String renders a sortable week key such as 2026-12-W3.
func (w WeekOfMonth) String() string {
	return fmt.Sprintf("%04d-%02d-W%d", w.Year, int(w.Month), w.Week)
}

// firstDay returns the first calendar day of the week.
func (w WeekOfMonth) firstDay() time.Time {
	return time.Date(w.Year, w.Month, (w.Week-1)*7+1, 0, 0, 0, 0, time.UTC)
}

// IsPriorityWeek reports whether a match belongs to the running or the previous telemetry week.
func IsPriorityWeek(matchDate, now time.Time) bool {
	current := WeekOf(now)
	previous := WeekOf(current.firstDay().AddDate(0, 0, -1))
	week := WeekOf(matchDate)
	return week == current || week == previous
}
