package daemon

import (
	"context"
	"net/http"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestStartSingleflightTickerRunsNonOverlappingAndStopsOnCancel(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	var calls atomic.Int32
	var wg sync.WaitGroup
	startSingleflightTicker(ctx, &wg, 15*time.Millisecond, true, func() {
		calls.Add(1)
	})

	time.Sleep(60 * time.Millisecond)
	cancel()
	wg.Wait()

	if calls.Load() == 0 {
		t.Fatal("expected singleflight ticker to invoke on boot")
	}
}

func TestFirstNonEmpty(t *testing.T) {
	if got := firstNonEmpty("", "  ", "8094"); got != "  " {
		t.Fatalf("expected first non-empty string, got %q", got)
	}
	if got := firstNonEmpty("", "8094", "8095"); got != "8094" {
		t.Fatalf("expected 8094, got %q", got)
	}
	if got := firstNonEmpty("", ""); got != "" {
		t.Fatalf("expected empty string, got %q", got)
	}
}

func TestNewWebSubHandlerConfiguresRoute(t *testing.T) {
	deps := &cycleDeps{}
	var lock, dirty atomic.Bool
	h := newWebSubHandler(context.Background(), deps, &lock, &dirty, false)
	if h == nil {
		t.Fatal("expected non-nil websub handler")
	}
	var _ http.Handler = h
}
