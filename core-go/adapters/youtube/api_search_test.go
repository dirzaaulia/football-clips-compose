package youtube

import (
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestHasExactTwoTeamMatchAndQuotaAccounting(t *testing.T) {
	match := domain.Match{HomeTeamName: "Arsenal", AwayTeamName: "Chelsea"}
	videos := []domain.VideoCandidate{
		{VideoID: "vid1", Title: "Arsenal 2-1 Chelsea | Premier League Highlights"},
		{VideoID: "vid2", Title: "Arsenal Training Inside"},
	}
	if !hasExactTwoTeamMatch(videos, match) {
		t.Fatal("expected exact two team match to succeed")
	}
	if hasExactTwoTeamMatch(videos[1:], match) {
		t.Fatal("expected single-team video to fail two-team check")
	}

	payload := youtubeSearchPayload{}
	payload.Items = append(payload.Items, struct {
		ID struct {
			VideoID string `json:"videoId"`
		} `json:"id"`
		Snippet struct {
			Title        string `json:"title"`
			ChannelTitle string `json:"channelTitle"`
			ChannelID    string `json:"channelId"`
			PublishedAt  string `json:"publishedAt"`
		} `json:"snippet"`
	}{})
	payload.Items[0].ID.VideoID = "abc123XYZ89"
	payload.Items[0].Snippet.Title = "Arsenal vs Chelsea"
	payload.Items[0].Snippet.ChannelTitle = "Arsenal"
	payload.Items[0].Snippet.PublishedAt = "2026-11-28T18:00:00Z"

	mapped := mapSearchItems(payload)
	if len(mapped) != 1 || mapped[0].VideoID != "abc123XYZ89" || mapped[0].Source != "API" {
		t.Fatalf("unexpected mapped search items: %+v", mapped)
	}
}
