package domain

import (
	"testing"
	"time"
)

func TestPacificQuotaDayWinterAndSummer(t *testing.T) {
	cases := []struct {
		now       time.Time
		date      string
		resetHour int
	}{
		{time.Date(2026, 12, 16, 6, 0, 0, 0, time.UTC), "2026-12-15", 8},
		{time.Date(2026, 12, 16, 9, 0, 0, 0, time.UTC), "2026-12-16", 8},
		{time.Date(2026, 7, 1, 10, 0, 0, 0, time.UTC), "2026-07-01", 7},
	}
	for _, c := range cases {
		d := PacificQuotaDay(c.now)
		if d.Date != c.date || d.ResetAt.Hour() != c.resetHour {
			t.Errorf("now=%v got date=%s reset=%v", c.now, d.Date, d.ResetAt)
		}
		if !d.StartAt.Before(c.now.Add(time.Second)) || !d.ResetAt.After(c.now) {
			t.Errorf("window does not contain now: %+v", d)
		}
	}
}
