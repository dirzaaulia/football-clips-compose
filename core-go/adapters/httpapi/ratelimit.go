package httpapi

import (
	"sync"
	"time"
)

const (
	defaultMaxRateLimitBuckets = 10000
	ratePruneInterval          = 30 * time.Second
)

type ipRateLimiter struct {
	mu        sync.Mutex
	limit     int
	maxKeys   int
	lastPrune time.Time
	buckets   map[string]rateWindow
}

type rateWindow struct {
	count   int
	resetAt time.Time
}

func newIPRateLimiter(limitPerMin int) *ipRateLimiter {
	return &ipRateLimiter{
		limit:     limitPerMin,
		maxKeys:   defaultMaxRateLimitBuckets,
		lastPrune: time.Now(),
		buckets:   make(map[string]rateWindow),
	}
}

func (l *ipRateLimiter) allow(ip string) (bool, int) {
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()
	if now.Sub(l.lastPrune) >= ratePruneInterval && len(l.buckets) > 0 {
		l.pruneExpiredLocked(now)
		l.lastPrune = now
	}
	if _, exists := l.buckets[ip]; !exists && len(l.buckets) >= l.maxKeys {
		l.pruneExpiredLocked(now)
		if len(l.buckets) >= l.maxKeys {
			l.evictOneLocked()
		}
	}
	win := l.buckets[ip]
	if now.After(win.resetAt) {
		win = rateWindow{count: 0, resetAt: now.Add(time.Minute)}
	}
	if win.count >= l.limit {
		retrySec := int(time.Until(win.resetAt).Seconds()) + 1
		if retrySec < 1 {
			retrySec = 1
		}
		return false, retrySec
	}
	win.count++
	l.buckets[ip] = win
	return true, 0
}

func (l *ipRateLimiter) pruneExpiredLocked(now time.Time) {
	for k, b := range l.buckets {
		if now.After(b.resetAt) {
			delete(l.buckets, k)
		}
	}
}

func (l *ipRateLimiter) evictOneLocked() {
	for k := range l.buckets {
		delete(l.buckets, k)
		return
	}
}
