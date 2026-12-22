package daemon

import (
	"testing"
)

func TestRunSafeRecoversPanic(t *testing.T) {
	completed := false
	runSafe(nil, "panic_test", func() {
		panic("boom")
	})
	runSafe(nil, "after_panic", func() {
		completed = true
	})
	if !completed {
		t.Fatalf("expected subsequent runSafe call to execute after panic recovery")
	}
}

func TestIsMassDropGuard(t *testing.T) {
	cases := []struct {
		total   int
		missing int
		want    bool
	}{
		{0, 0, false},
		{100, 0, false},
		{100, 5, false},
		{100, 20, false},
		{100, 21, true},
		{50, 50, true},
		{1, 1, true},
	}
	for _, tc := range cases {
		if got := isMassDrop(tc.total, tc.missing); got != tc.want {
			t.Errorf("isMassDrop(%d, %d) = %v, want %v", tc.total, tc.missing, got, tc.want)
		}
	}
}
