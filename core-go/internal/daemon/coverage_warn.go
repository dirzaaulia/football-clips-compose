package daemon

import "time"

// shouldWarnCoverage rate-limits the backlog warning to once per hour so it stays a signal.
func shouldWarnCoverage(d *cycleDeps, now time.Time) bool {
	last := d.lastCoverageWarn.Load()
	if last != 0 && now.Unix()-last < int64(time.Hour/time.Second) {
		return false
	}
	return d.lastCoverageWarn.CompareAndSwap(last, now.Unix())
}
