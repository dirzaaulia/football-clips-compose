package usecases

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type pushRecorder struct {
	sent      int
	failTimes int
}

func (p *pushRecorder) NotifyMatchEvent(context.Context, domain.Match, string, int, int) error {
	return nil
}

func (p *pushRecorder) NotifyHighlightLinked(context.Context, domain.Match, string, string, int, int) error {
	if p.failTimes > 0 {
		p.failTimes--
		return errors.New("temporary fcm error")
	}
	p.sent++
	return nil
}

type claimRepo struct {
	*stubMatchRepo
	claimed  bool
	released int
}

func (c *claimRepo) ClaimHighlightPush(context.Context, int64) (bool, error) {
	first := !c.claimed
	c.claimed = true
	return first, nil
}

func (c *claimRepo) ReleaseHighlightPush(context.Context, int64) error {
	c.claimed = false
	c.released++
	return nil
}

func TestNotifyFirstLinkOnlyOnceForFreshLiveFinds(t *testing.T) {
	linked := "old"
	fresh := domain.Match{ID: 1, UTCDate: time.Now().Add(-3 * time.Hour)}
	stale := domain.Match{ID: 2, UTCDate: time.Now().Add(-72 * time.Hour)}
	upgraded := fresh
	upgraded.HighlightVideoID = &linked
	cases := []struct {
		name  string
		ctx   context.Context
		match domain.Match
		want  int
	}{
		{"fresh first link", context.Background(), fresh, 1},
		{"old match", context.Background(), stale, 0},
		{"upgrade", context.Background(), upgraded, 0},
		{"repair or resync", withoutPush(context.Background()), fresh, 0},
	}
	for _, tc := range cases {
		fcm := &pushRecorder{}
		repo := &claimRepo{stubMatchRepo: &stubMatchRepo{}}
		uc := NewFindHighlightUseCase(nil, nil, repo, nil, false).WithFCM(fcm)
		uc.notifyFirstLink(tc.ctx, tc.match, "v", "t")
		uc.notifyFirstLink(tc.ctx, tc.match, "v2", "t")
		if fcm.sent != tc.want {
			t.Errorf("%s: sent %d pushes, want %d", tc.name, fcm.sent, tc.want)
		}
	}
}

func TestNotifyFirstLinkRetriesAndReleasesOnPersistentFailure(t *testing.T) {
	fresh := domain.Match{ID: 99, UTCDate: time.Now().Add(-2 * time.Hour)}

	// Transient failure succeeds on retry without releasing the claim.
	transientFCM := &pushRecorder{failTimes: 1}
	transientRepo := &claimRepo{stubMatchRepo: &stubMatchRepo{}}
	uc1 := NewFindHighlightUseCase(nil, nil, transientRepo, nil, false).WithFCM(transientFCM)
	uc1.notifyFirstLink(context.Background(), fresh, "v1", "title")
	if transientFCM.sent != 1 || transientRepo.released != 0 {
		t.Fatalf("transient: sent=%d released=%d, want sent=1 released=0", transientFCM.sent, transientRepo.released)
	}

	// Persistent failure releases claim so the next cycle can retry.
	downFCM := &pushRecorder{failTimes: 5}
	downRepo := &claimRepo{stubMatchRepo: &stubMatchRepo{}}
	uc2 := NewFindHighlightUseCase(nil, nil, downRepo, nil, false).WithFCM(downFCM)
	uc2.notifyFirstLink(context.Background(), fresh, "v2", "title")
	if downFCM.sent != 0 || downRepo.released != 1 || downRepo.claimed {
		t.Fatalf("persistent: sent=%d released=%d claimed=%v, want 0/1/false", downFCM.sent, downRepo.released, downRepo.claimed)
	}
}
