package youtube

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestReserveQuotaEnforcesReserveAndHardCap(t *testing.T) {
	c := NewClient("fake-key", nil)
	c.quotaDateUTC = pacificToday()
	c.dailyLimit = 60000
	c.targetQuota = 54000
	c.quotaUsedToday = 53999

	if err := c.ReserveQuota(1, false); err != nil {
		t.Fatalf("expected non-critical 54000th unit to succeed, got %v", err)
	}
	if err := c.ReserveQuota(1, false); !errors.Is(err, domain.ErrQuotaExhausted) {
		t.Fatalf("expected non-critical call past targetQuota to fail with ErrQuotaExhausted, got %v", err)
	}
	if err := c.ReserveQuota(1, true); err != nil {
		t.Fatalf("expected critical call to use 6000-unit reserve, got %v", err)
	}
	c.quotaUsedToday = 60000
	if err := c.ReserveQuota(1, true); !errors.Is(err, domain.ErrQuotaExhausted) {
		t.Fatalf("expected critical call at hard cap to fail, got %v", err)
	}
}

func TestClassifyExternalHTTPErrorTripsBreaker(t *testing.T) {
	c := NewClient("fake-key", nil)
	c.quotaDateUTC = pacificToday()
	err := c.ClassifyExternalHTTPError(http.StatusForbidden, `{"error":{"errors":[{"reason":"quotaExceeded"}]}}`, "videos.list")
	if !errors.Is(err, domain.ErrQuotaExhausted) {
		t.Fatalf("expected ErrQuotaExhausted, got %v", err)
	}
	if !c.IsQuotaBreakerTripped() {
		t.Fatalf("expected quota breaker tripped")
	}
	if rErr := c.ReserveQuota(1, true); !errors.Is(rErr, domain.ErrQuotaExhausted) {
		t.Fatalf("expected ReserveQuota blocked while tripped, got %v", rErr)
	}
}

func TestIsShortReturnsTrueForShortVideo(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer srv.Close()

	c := NewClient("fake-key", nil).WithShortsProbe(NewShortsProbe())
	c.shortCache.Store("abc123short", true)
	if !c.IsShort(context.Background(), "abc123short", 35) {
		t.Fatalf("expected IsShort to return true for cached short")
	}
}
