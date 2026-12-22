package youtube

import (
	"context"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ReserveQuota atomically claims quota units before an HTTP call (preventing TOCTOU overshoot).
// Non-critical background jobs stop at targetQuota (preserving the 6,000-unit reserve for urgent highlights).
func (c *Client) ReserveQuota(units int, critical bool) error {
	if units <= 0 {
		return nil
	}
	c.quotaMu.Lock()
	c.ensureCurrentQuotaDayLocked()
	if c.quotaTrippedDate == c.quotaDateUTC {
		c.quotaMu.Unlock()
		return domain.ErrQuotaExhausted
	}
	limit := c.dailyLimit
	if !critical && c.targetQuota > 0 && c.targetQuota < limit {
		limit = c.targetQuota
	}
	if c.quotaUsedToday+units > limit {
		c.quotaMu.Unlock()
		return domain.ErrQuotaExhausted
	}
	c.quotaUsedToday += units
	dateUTC := c.quotaDateUTC
	store := c.quotaStore
	c.quotaMu.Unlock()

	c.persistQuotaUnits(store, dateUTC, units)
	return nil
}

// RefundQuota returns reserved units when a request fails locally before reaching Google.
func (c *Client) RefundQuota(units int) {
	if units <= 0 {
		return
	}
	c.quotaMu.Lock()
	c.quotaUsedToday = max(0, c.quotaUsedToday-units)
	c.quotaMu.Unlock()
}

// TripQuotaBreaker stops YouTube API calls for the remainder of the current Pacific quota day.
func (c *Client) TripQuotaBreaker(reason string) {
	c.quotaMu.Lock()
	c.ensureCurrentQuotaDayLocked()
	alreadyTripped := c.quotaTrippedDate == c.quotaDateUTC
	c.quotaTrippedDate = c.quotaDateUTC
	if c.quotaUsedToday < c.dailyLimit {
		c.quotaUsedToday = c.dailyLimit
	}
	dateUTC := c.quotaDateUTC
	c.quotaMu.Unlock()
	if !alreadyTripped {
		slog.Warn("[YT_QUOTA_BREAKER_TRIPPED]", slog.String("quota_date", dateUTC), slog.String("reason", reason))
	}
}

// IsQuotaBreakerTripped reports whether the Pacific-day quota circuit breaker is currently open.
func (c *Client) IsQuotaBreakerTripped() bool {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	return c.quotaTrippedDate == c.quotaDateUTC
}

// classifyHTTPError inspects 403/429 bodies and trips the daily circuit breaker on quota errors.
func (c *Client) classifyHTTPError(resp *http.Response, op string) error {
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	return c.ClassifyExternalHTTPError(resp.StatusCode, string(body), op)
}

// ClassifyExternalHTTPError lets daemon callers trip the shared breaker on YouTube 403/429 quota responses.
func (c *Client) ClassifyExternalHTTPError(statusCode int, body, op string) error {
	if statusCode == http.StatusForbidden || statusCode == http.StatusTooManyRequests {
		low := strings.ToLower(body)
		for _, marker := range []string{"quotaexceeded", "dailylimitexceeded", "ratelimitexceeded", "userratelimitexceeded"} {
			if strings.Contains(low, marker) {
				c.TripQuotaBreaker(fmt.Sprintf("%s HTTP %d %s", op, statusCode, marker))
				return fmt.Errorf("%s status %d: %w", op, statusCode, domain.ErrQuotaExhausted)
			}
		}
		if statusCode == http.StatusForbidden {
			c.TripQuotaBreaker(fmt.Sprintf("%s HTTP 403", op))
			return fmt.Errorf("%s status 403: %w", op, domain.ErrQuotaExhausted)
		}
	}
	return fmt.Errorf("%s status %d", op, statusCode)
}

func (c *Client) persistQuotaUnits(store QuotaStore, dateUTC string, units int) {
	if store == nil || units <= 0 {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	persisted, err := store.AddDailyQuota(ctx, dateUTC, units)
	if err != nil {
		slog.Warn("[QUOTA_PERSIST_ERROR] daily quota not stored", slog.String("err", err.Error()))
		return
	}
	c.quotaMu.Lock()
	if c.quotaDateUTC == dateUTC && persisted > c.quotaUsedToday {
		c.quotaUsedToday = persisted
	}
	c.quotaMu.Unlock()
}
