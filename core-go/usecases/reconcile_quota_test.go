package usecases

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type fakeGauge struct {
	used   int
	source string
}

func (g *fakeGauge) GetQuotaUsed() int { return g.used }
func (g *fakeGauge) SyncQuotaFloor(u int, s string) int {
	if u > g.used {
		g.used = u
	}
	g.source = s
	return g.used
}

type fakeFetcher struct {
	units int
	err   error
}

func (f fakeFetcher) FetchSnapshot(context.Context, time.Time) (domain.QuotaSnapshot, error) {
	return domain.QuotaSnapshot{Units: f.units, Searches: 3, UnitsLimit: 60000, SearchLimit: 50000}, f.err
}

type fakeStore struct{ raised int }

func (s *fakeStore) RaiseDailyQuota(_ context.Context, _ string, u int) error {
	s.raised = u
	return nil
}

func TestReconcileQuota(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	cases := []struct {
		name       string
		local      int
		fetch      fakeFetcher
		wantUsed   int
		wantSource string
		wantErr    bool
	}{
		{"google higher wins", 700, fakeFetcher{units: 52000}, 52000, QuotaSourceGoogle, false},
		{"local higher is kept", 9000, fakeFetcher{units: 100}, 9000, QuotaSourceGoogle, false},
		{"api error falls back to local", 700, fakeFetcher{err: errors.New("boom")}, 700, QuotaSourceLocal, true},
	}
	for _, c := range cases {
		g, s := &fakeGauge{used: c.local}, &fakeStore{}
		got, src, err := NewReconcileQuotaUseCase(g, c.fetch, s, logger).Execute(context.Background())
		if got != c.wantUsed || src != c.wantSource || (err != nil) != c.wantErr {
			t.Errorf("%s: got=%d src=%s err=%v", c.name, got, src, err)
		}
	}
}

func TestReconcileQuotaWithoutFetcher(t *testing.T) {
	g := &fakeGauge{used: 5}
	got, src, err := NewReconcileQuotaUseCase(g, nil, &fakeStore{}, slog.New(slog.NewTextHandler(io.Discard, nil))).Execute(context.Background())
	if err != nil || got != 5 || src != QuotaSourceLocal {
		t.Fatalf("got=%d src=%s err=%v", got, src, err)
	}
}
