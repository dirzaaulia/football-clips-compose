package usecases

import (
	"context"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type pushRecorder struct{ sent int }

func (p *pushRecorder) NotifyMatchEvent(context.Context, domain.Match, string, int, int) error {
	return nil
}

func (p *pushRecorder) NotifyHighlightLinked(context.Context, domain.Match, string, string, int, int) error {
	p.sent++
	return nil
}

type claimRepo struct {
	*stubMatchRepo
	claimed bool
}

func (c *claimRepo) ClaimHighlightPush(context.Context, int64) (bool, error) {
	first := !c.claimed
	c.claimed = true
	return first, nil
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
