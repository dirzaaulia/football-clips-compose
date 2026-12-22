package youtube

import (
	"context"
	"errors"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestParseISODuration(t *testing.T) {
	tests := []struct {
		iso  string
		want int
	}{
		{"PT10M15S", 615},
		{"PT2M30S", 150},
		{"PT1H", 3600},
		{"PT1H2M3S", 3723},
		{"PT45S", 45},
		{"", 0},
		{"INVALID", 0},
	}

	for _, tt := range tests {
		got := parseISODuration(tt.iso)
		if got != tt.want {
			t.Errorf("parseISODuration(%q) = %d, want %d", tt.iso, got, tt.want)
		}
	}
}

func TestApplyBatchDetailsAndDropUnhealthy(t *testing.T) {
	batch := []domain.VideoCandidate{
		{VideoID: "ok_vid", WatchabilityPct: 100},
		{VideoID: "deleted_vid", WatchabilityPct: 100},
		{VideoID: "private_vid", WatchabilityPct: 100},
		{VideoID: "unprocessed_vid", WatchabilityPct: 100},
	}
	idMap := map[string]int{
		"ok_vid":          0,
		"deleted_vid":     1,
		"private_vid":     2,
		"unprocessed_vid": 3,
	}
	var payload youtubeVideosResponse
	payload.Items = []struct {
		ID      string `json:"id"`
		Snippet struct {
			LiveBroadcastContent string `json:"liveBroadcastContent"`
		} `json:"snippet"`
		ContentDetails struct {
			Duration          string `json:"duration"`
			RegionRestriction struct {
				Allowed []string `json:"allowed"`
				Blocked []string `json:"blocked"`
			} `json:"regionRestriction"`
		} `json:"contentDetails"`
		Status struct {
			Embeddable    bool   `json:"embeddable"`
			PrivacyStatus string `json:"privacyStatus"`
			UploadStatus  string `json:"uploadStatus"`
		} `json:"status"`
		Statistics struct {
			ViewCount string `json:"viewCount"`
			LikeCount string `json:"likeCount"`
		} `json:"statistics"`
	}{
		{ID: "ok_vid"},
		{ID: "private_vid"},
		{ID: "unprocessed_vid"},
	}
	payload.Items[0].Status.Embeddable = true
	payload.Items[0].Status.PrivacyStatus = "public"
	payload.Items[0].Status.UploadStatus = "processed"
	payload.Items[0].ContentDetails.Duration = "PT4M20S"
	payload.Items[1].Status.PrivacyStatus = "private"
	payload.Items[1].Status.UploadStatus = "processed"
	payload.Items[2].Status.PrivacyStatus = "public"
	payload.Items[2].Status.UploadStatus = "deleted"

	applyBatchDetails(batch, idMap, payload)
	checked := map[string]bool{
		"ok_vid":          true,
		"deleted_vid":     true,
		"private_vid":     true,
		"unprocessed_vid": true,
	}
	got := dropUnhealthyChecked(batch, checked)
	if len(got) != 1 || got[0].VideoID != "ok_vid" || !got[0].DetailsEnriched {
		t.Fatalf("expected only ok_vid enriched, got %+v", got)
	}
}

func TestEnrichCandidateDetailsReturnsQuotaExhausted(t *testing.T) {
	c := NewClient("fake-key", nil)
	c.quotaDateUTC = pacificToday()
	c.dailyLimit = 10
	c.quotaUsedToday = 10

	_, err := c.EnrichCandidateDetails(context.Background(), []domain.VideoCandidate{
		{VideoID: "Bok8A8zRau0", Title: "Chelsea 0-2 Aston Villa | HIGHLIGHTS"},
	})
	if !errors.Is(err, domain.ErrQuotaExhausted) {
		t.Fatalf("expected domain.ErrQuotaExhausted, got %v", err)
	}
}
