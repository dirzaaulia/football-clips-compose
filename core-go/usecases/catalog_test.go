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

func TestCatalogCoversWorldwideIgnoresAmbiguousInterview(t *testing.T) {
	hs, as := 1, 1
	kickoff := time.Date(2026, 12, 27, 19, 0, 0, 0, time.UTC)
	pub := kickoff.Add(2 * time.Hour)
	match := domain.Match{
		ID: 401878735, UTCDate: kickoff, HomeTeamName: "Crystal Palace", AwayTeamName: "Arsenal",
		HomeScore: &hs, AwayScore: &as,
	}
	interview := domain.VideoCandidate{
		VideoID: "76FuXPudE4Q", Title: "David Raya shares his frustrations after Arsenal's 1-1 draw at Crystal Palace",
		ChannelHandle: "Sky Sports Premier League", Tier: 1, DurationSeconds: 134,
		PublishedAt: &pub, WatchabilityPct: 100, DetailsEnriched: true,
	}
	if catalogCoversWorldwide(match, []domain.VideoCandidate{interview}) {
		t.Fatal("unverified 100% WW interview in catalog must not suppress remote discovery")
	}
	realWW := domain.VideoCandidate{
		VideoID: "wwhl1", Title: "Crystal Palace 1-1 Arsenal | Premier League Highlights",
		ChannelHandle: "Premier League", Tier: 1, DurationSeconds: 186,
		PublishedAt: &pub, WatchabilityPct: 100, DetailsEnriched: true,
	}
	if !catalogCoversWorldwide(match, []domain.VideoCandidate{realWW}) {
		t.Fatal("explicit 100% WW highlight in catalog should satisfy worldwide target")
	}
}
