package youtube

// defaultSearchLimit is Google's default search.list allowance, used until the project limit is synced.
const defaultSearchLimit = 100

// SyncSearchUsage applies Google's recorded search.list usage and the project's daily limit. search.list has
// its own bucket (one call each), so it never consumes default quota units.
func (c *Client) SyncSearchUsage(used, limit int) {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	c.searchUsed = max(c.searchUsed, used)
	if limit > 0 {
		c.searchLimit = limit
	}
}

// CanSearch reports whether a search.list call is still available today.
func (c *Client) CanSearch() bool {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	limit := c.searchLimit
	if limit == 0 {
		limit = defaultSearchLimit
	}
	return c.searchUsed < limit
}

func (c *Client) recordSearch() {
	c.quotaMu.Lock()
	defer c.quotaMu.Unlock()
	c.ensureCurrentQuotaDayLocked()
	c.searchUsed++
}
