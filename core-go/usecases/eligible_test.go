package usecases

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestComplementaryBackupSkipsClipsAndFullMatches(t *testing.T) {
	kickoff := time.Date(2026, 12, 13, 16, 30, 0, 0, time.UTC)
	published := kickoff.Add(6 * time.Hour)
	match := domain.Match{UTCDate: kickoff, HomeTeamName: "TSG Hoffenheim", AwayTeamName: "Bayern Munich"}
	video := func(id string, seconds int, allowed []string) domain.VideoCandidate {
		return domain.VideoCandidate{
			VideoID: id, Tier: 2, DurationSeconds: seconds, PublishedAt: &published,
			AllowedCountries: allowed, Title: "TSG Hoffenheim - Bayern Munich Highlights",
		}
	}
	candidates := []domain.VideoCandidate{
		video("clip", 22, nil),
		video("fullmatch", 8255, nil),
		video("highlight", 274, []string{"AT", "CH", "DE"}),
	}
	primary := &domain.RegionInfo{Blocked: []string{"AT", "CH", "DE"}}

	got := collectComplementaryForSet(match, "primary", []*domain.RegionInfo{primary}, candidates, false)

	if len(got) != 1 || got[0].VideoID != "highlight" {
		t.Fatalf("want only the highlight, got %v", got)
	}
}
