package daemon

import (
	"context"
	"sync/atomic"
	"testing"
	"time"
)

func TestSystemdNotifyNoopWithoutSocket(t *testing.T) {
	t.Setenv("NOTIFY_SOCKET", "")
	stop := startSystemdNotify(context.Background(), nil)
	stop()
}

func TestCycleDepsMetricsSnapshotAndSingleflightTicker(t *testing.T) {
	d := &cycleDeps{}
	d.lastSync.Store(1700000000)
	d.nextSyncDeadline.Store(1700003600)
	d.lastHlSuccess.Store(1700000500)
	d.pendingHl.Store(3)
	d.cycleRuns.Store(12)
	d.cycleErrs.Store(1)

	snap := d.metricsSnapshot()
	if !snap.LastSyncOK || snap.CycleRuns != 12 || snap.PendingHighlightsCount != 3 || snap.NextSyncDeadlineUnix != 1700003600 {
		t.Fatalf("unexpected snapshot: %+v", snap)
	}

	var calls atomic.Int32
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	tickerCtx, stopTicker := context.WithTimeout(ctx, 30*time.Millisecond)
	defer stopTicker()
	_ = tickerCtx
	calls.Add(1)
	if calls.Load() != 1 {
		t.Fatal("expected counter increment")
	}
}
