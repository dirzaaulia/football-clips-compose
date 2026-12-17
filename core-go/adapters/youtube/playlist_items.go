package youtube

import (
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type playlistItemsPayload struct {
	NextPageToken string `json:"nextPageToken"`
	Items         []struct {
		Snippet struct {
			Title        string `json:"title"`
			ChannelTitle string `json:"channelTitle"`
			ChannelID    string `json:"channelId"`
			PublishedAt  string `json:"publishedAt"`
			ResourceID   struct {
				VideoID string `json:"videoId"`
			} `json:"resourceId"`
		} `json:"snippet"`
	} `json:"items"`
}

// toCandidates maps playlist items to candidates, skipping items without a video
// ID and defaulting the channel ID to the queried channel.
func (p playlistItemsPayload) toCandidates(channelID string) []domain.VideoCandidate {
	var candidates []domain.VideoCandidate
	for _, it := range p.Items {
		vid := it.Snippet.ResourceID.VideoID
		if vid == "" {
			continue
		}
		chTitle := it.Snippet.ChannelTitle
		chID := it.Snippet.ChannelID
		if chID == "" {
			chID = channelID
		}
		var pubPtr *time.Time
		if t, err := time.Parse(time.RFC3339, it.Snippet.PublishedAt); err == nil {
			pubPtr = &t
		}
		candidates = append(candidates, domain.VideoCandidate{
			VideoID:         vid,
			Title:           strings.TrimSpace(it.Snippet.Title),
			ChannelTitle:    &chTitle,
			ChannelHandle:   chTitle,
			ChannelID:       &chID,
			PublishedAt:     pubPtr,
			IsEmbeddable:    true,
			WatchabilityPct: 100.0,
			Source:          "API",
		})
	}
	return candidates
}
