package youtube

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func vidAt(id string, t time.Time) domain.VideoCandidate {
	return domain.VideoCandidate{VideoID: id, PublishedAt: &t}
}

func TestUploadsReachBack(t *testing.T) {
	now := time.Now().UTC()
	vids := []domain.VideoCandidate{vidAt("a", now.Add(-48*time.Hour)), vidAt("b", now.Add(-10*time.Hour))}
	if _, ok := uploadsReachBack(vids, true, now.Add(-72*time.Hour)); ok {
		t.Fatal("window not reached while more pages exist")
	}
	if _, ok := uploadsReachBack(vids, true, now.Add(-24*time.Hour)); !ok {
		t.Fatal("window reached when oldest upload predates needBack")
	}
	if _, ok := uploadsReachBack(vids, false, now.Add(-720*time.Hour)); !ok {
		t.Fatal("a channel without more pages is fully scanned")
	}
}

func TestMergeUniqueCandidates(t *testing.T) {
	got := mergeUniqueCandidates(
		[]domain.VideoCandidate{{VideoID: "a"}},
		[]domain.VideoCandidate{{VideoID: "a"}, {VideoID: "b"}},
	)
	if len(got) != 2 {
		t.Fatalf("want 2 unique, got %d", len(got))
	}
}

func TestUploadsCacheRespectsWindow(t *testing.T) {
	var u uploadsCache
	now := time.Now().UTC()
	u.put("UCx", cachedUploads{fetched: time.Now(), oldest: now.Add(-24 * time.Hour), covered: false})
	if _, ok := u.get("UCx", now.Add(-72*time.Hour)); ok {
		t.Fatal("cache must not serve a window it did not cover")
	}
	if _, ok := u.get("UCx", now.Add(-12*time.Hour)); !ok {
		t.Fatal("cache should serve a covered window")
	}
}
