package youtube

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestCanRunAPISearch(t *testing.T) {
	linked := "abc"
	tests := []struct {
		name   string
		video  *string
		sweeps int
		age    time.Duration
		want   bool
	}{
		{"not yet swept", nil, 0, time.Hour, false},
		{"first miss", nil, firstSearchSweep, time.Hour, true},
		{"between searches", nil, 3, 24 * time.Hour, false},
		{"last search", nil, lastSearchSweep, 24 * time.Hour, true},
		{"already linked", &linked, firstSearchSweep, time.Hour, false},
		{"too old", nil, firstSearchSweep, 50 * 24 * time.Hour, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := NewClient("key", NewRSSClient(), nil)
			match := domain.Match{
				UTCDate:          time.Now().Add(-tt.age),
				HighlightVideoID: tt.video,
				RegionInfo:       &domain.RegionInfo{SweepCount: tt.sweeps},
			}
			if got := c.canRunAPISearch(match); got != tt.want {
				t.Errorf("canRunAPISearch() = %v, want %v", got, tt.want)
			}
		})
	}
}
