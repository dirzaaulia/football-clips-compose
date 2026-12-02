package youtube

import (
	"context"
	"time"
)

// QuotaStore persists daily YouTube Data API quota counts across daemon restarts.
type QuotaStore interface {
	LoadDailyQuota(ctx context.Context, quotaDate string) (int, error)
	AddDailyQuota(ctx context.Context, quotaDate string, units int) (int, error)
}

// WithQuotaStore attaches persistent PostgreSQL quota accounting so restarts retain daily usage.
func (c *Client) WithQuotaStore(store QuotaStore) *Client {
	c.quotaStore = store
	if store != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		c.quotaMu.Lock()
		c.ensureCurrentQuotaDayLocked()
		if used, err := store.LoadDailyQuota(ctx, c.quotaDateUTC); err == nil && used > c.quotaUsedToday {
			c.quotaUsedToday = used
		}
		c.quotaMu.Unlock()
	}
	return c
}

func (c *Client) ensureCurrentQuotaDayLocked() {
	today := time.Now().UTC().Format("2006-01-02")
	if c.quotaDateUTC == today {
		return
	}
	c.quotaDateUTC = today
	c.quotaUsedToday = 0
	if c.quotaStore == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if used, err := c.quotaStore.LoadDailyQuota(ctx, today); err == nil && used > 0 {
		c.quotaUsedToday = used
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
	if persisted, err := store.AddDailyQuota(ctx, dateUTC, units); err == nil {
		c.quotaMu.Lock()
		if c.quotaDateUTC == dateUTC && persisted > c.quotaUsedToday {
			c.quotaUsedToday = persisted
		}
		c.quotaMu.Unlock()
	}
}
