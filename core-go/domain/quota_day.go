package domain

import (
	"errors"
	"time"
)

// ErrQuotaExhausted signals that the daily YouTube Data API quota budget is depleted.
var ErrQuotaExhausted = errors.New("youtube daily quota exhausted")

// QuotaDay describes the YouTube quota day, which runs midnight to midnight Pacific time.
type QuotaDay struct {
	Date    string    // YYYY-MM-DD in Pacific time
	StartAt time.Time // UTC instant the quota day began
	ResetAt time.Time // UTC instant the quota resets
}

// PacificQuotaDay returns the quota day containing now.
func PacificQuotaDay(now time.Time) QuotaDay {
	loc, err := time.LoadLocation("America/Los_Angeles")
	if err != nil {
		loc = time.FixedZone("PST", -8*3600)
	}
	local := now.In(loc)
	start := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, loc)
	return QuotaDay{
		Date:    start.Format("2006-01-02"),
		StartAt: start.UTC(),
		ResetAt: start.AddDate(0, 0, 1).UTC(),
	}
}

// QuotaSnapshot is Google's own accounting of YouTube quota for the current quota day.
type QuotaSnapshot struct {
	Units       int // default bucket units consumed
	Searches    int // search.list requests consumed (separate bucket)
	UnitsLimit  int // 0 when unknown
	SearchLimit int // 0 when unknown
}
