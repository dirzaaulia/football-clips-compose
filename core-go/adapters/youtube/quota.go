package youtube

import (
	"context"
	"log/slog"
	"time"
)

// QuotaStore persists daily YouTube Data API quota counts across daemon restarts.
type QuotaStore interface {
	LoadDailyQuota(ctx context.Context, quotaDate string) (int, error)
	AddDailyQuota(ctx context.Context, quotaDate string, units int) (int, error)
	RaiseDailyQuota(ctx context.Context, quotaDate string, units int) error
}

// WithQuotaStore attaches persistent PostgreSQL quota accounting so restarts retain daily usage.
func (c *Client) WithQuotaStore(store QuotaStore) *Client {
	c.quotaStore = store
	if store != nil {
		today := pacificToday()
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		used, err := store.LoadDailyQuota(ctx, today)
		cancel()
		c.quotaMu.Lock()
		c.quotaDateUTC = today
		if err == nil && used > c.quotaUsedToday {
			c.quotaUsedToday = used
		}
		c.quotaMu.Unlock()
	}
	return c
}

func pacificToday() string {
	loc, err := time.LoadLocation("America/Los_Angeles")
	if err != nil {
		loc = time.FixedZone("PST", -8*3600)
	}
	return time.Now().In(loc).Format("2006-01-02")
}

func (c *Client) ensureCurrentQuotaDayLocked() {
	today := pacificToday()
	if c.quotaDateUTC == today {
		return
	}
	store := c.quotaStore
	var loaded int
	var loadErr error
	if store != nil {
		c.quotaMu.Unlock()
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		loaded, loadErr = store.LoadDailyQuota(ctx, today)
		cancel()
		c.quotaMu.Lock()
		if c.quotaDateUTC == today {
			return
		}
	}
	c.quotaDateUTC = today
	c.quotaUsedToday, c.searchUsed, c.quotaTrippedDate = 0, 0, ""
	if loadErr == nil && loaded > c.quotaUsedToday {
		c.quotaUsedToday = loaded
	}
}

// GetQuotaUsed returns YouTube API quota units consumed on the current UTC day.
func (c *Client) GetQuotaUsed() int {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	return c.quotaUsedToday
}

// GetRemainingQuota returns available quota units for the current UTC day.
func (c *Client) GetRemainingQuota() int {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	return c.dailyLimit - c.quotaUsedToday
}

// SyncQuotaFloor raises today's usage to units (never lowers it) and stamps the sync source.
func (c *Client) SyncQuotaFloor(units int, source string) int {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	if units > c.quotaUsedToday {
		c.quotaUsedToday = units
	}
	c.quotaSource = source
	c.quotaSyncedAt = time.Now().UTC()
	return c.quotaUsedToday
}

// QuotaSyncInfo returns where the usage figure last came from and when.
func (c *Client) QuotaSyncInfo() (string, time.Time) {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	return c.quotaSource, c.quotaSyncedAt
}

// DailyLimit returns the configured daily quota ceiling.
func (c *Client) DailyLimit() int { return c.dailyLimit }

// RecordExternalQuota records quota units consumed by auxiliary services (e.g. dead video healer).
func (c *Client) RecordExternalQuota(units int) {
	if units > 0 {
		c.recordQuota(units)
	}
}

func (c *Client) recordQuota(units int) {
	c.quotaMu.Lock()
	c.ensureCurrentQuotaDayLocked()
	c.quotaUsedToday += units
	dateUTC := c.quotaDateUTC
	store := c.quotaStore
	c.quotaMu.Unlock()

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
