package domain

import "testing"

func TestNeedsVerdictIsUnifiedAcrossAllChannels(t *testing.T) {
	m := Match{HomeTeamName: "Crystal Palace", AwayTeamName: "Arsenal", HomeScore: intPtr(1), AwayScore: intPtr(1)}
	cases := []struct {
		name string
		cand VideoCandidate
		want bool
	}{
		{
			name: "broadcaster interview with scoreline needs verdict",
			cand: VideoCandidate{
				VideoID: "76FuXPudE4Q", DurationSeconds: 134, ChannelHandle: "Sky Sports Premier League",
				Title: "David Raya shares his frustrations after Arsenal's 1-1 draw at Crystal Palace",
			},
			want: true,
		},
		{
			name: "club ambiguous upload needs verdict",
			cand: VideoCandidate{
				VideoID: "club1", DurationSeconds: 140, ChannelHandle: "Arsenal",
				Title: "Behind the scenes after Crystal Palace",
			},
			want: true,
		},
		{
			name: "broadcaster explicit highlight skips verdict",
			cand: VideoCandidate{
				VideoID: "r7eOMURNVi4", DurationSeconds: 186, ChannelHandle: "Sky Sports Premier League",
				Title: "Disasi header cancels out Havertz goal | Crystal Palace 1-1 Arsenal | Premier League Highlights",
			},
			want: false,
		},
		{
			name: "clean scoreline without interview phrasing skips verdict",
			cand: VideoCandidate{
				VideoID: "clean1", DurationSeconds: 180, ChannelHandle: "Premier League",
				Title: "Crystal Palace 1-1 Arsenal | Premier League",
			},
			want: false,
		},
		{
			name: "already verified upload skips verdict",
			cand: VideoCandidate{
				VideoID: "76FuXPudE4Q", DurationSeconds: 134, ChannelHandle: "Sky Sports Premier League",
				Title:   "David Raya shares his frustrations after Arsenal's 1-1 draw at Crystal Palace",
				Verdict: VerdictPress,
			},
			want: false,
		},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := NeedsVerdict(m, tc.cand); got != tc.want {
				t.Fatalf("NeedsVerdict() = %v, want %v", got, tc.want)
			}
		})
	}
}
