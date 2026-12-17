package usecases

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestNamesMatch(t *testing.T) {
	kickoff := time.Date(2026, 10, 1, 19, 0, 0, 0, time.UTC)
	match := domain.Match{UTCDate: kickoff, HomeTeamName: "Feyenoord Rotterdam", AwayTeamName: "Excelsior"}
	tests := []struct {
		name, title, channel string
		after                time.Duration
		want                 bool
	}{
		{"both teams", "Highlights Feyenoord - Excelsior", "ESPN NL", time.Hour, true},
		{"own channel names opponent", "A great night against Excelsior", "Feyenoord Rotterdam", time.Hour, true},
		{"own channel days later", "A great night against Excelsior", "Feyenoord Rotterdam", 100 * time.Hour, false},
		{"league channel names one team", "Best saves against Excelsior", "ESPN NL", time.Hour, false},
		{"own channel names no team", "A great night", "Feyenoord Rotterdam", time.Hour, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			published := kickoff.Add(tt.after)
			v := domain.VideoCandidate{Title: tt.title, ChannelHandle: tt.channel, PublishedAt: &published}
			if got := namesMatch(v, match); got != tt.want {
				t.Errorf("namesMatch() = %v, want %v", got, tt.want)
			}
		})
	}
}
