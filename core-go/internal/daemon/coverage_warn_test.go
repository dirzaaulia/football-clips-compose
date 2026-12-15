package daemon

import (
	"testing"
	"time"
)

func TestShouldWarnCoverageRateLimit(t *testing.T) {
	d := &cycleDeps{}
	base := time.Unix(1_800_000_000, 0)
	cases := []struct {
		name string
		at   time.Time
		want bool
	}{
		{"first call warns", base, true},
		{"within the hour is silent", base.Add(59 * time.Minute), false},
		{"after the hour warns again", base.Add(61 * time.Minute), true},
	}
	for _, tc := range cases {
		if got := shouldWarnCoverage(d, tc.at); got != tc.want {
			t.Fatalf("%s: got %v want %v", tc.name, got, tc.want)
		}
	}
}
