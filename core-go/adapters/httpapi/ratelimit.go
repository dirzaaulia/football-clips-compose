package httpapi

import (
	"sync"
	"time"
)

const defaultMaxRateLimitBuckets = 10000

type ipRateLimiter struct {
	mu      sync.Mutex
	limit   int
	maxKeys int
	buckets map[string]rateWindow
}

type rateWindow struct {
	count   int
	resetAt time.Time
}

func newIPRateLimiter(limitPerMin int) *ipRateLimiter {
	return &ipRateLimiter{
		limit:   limitPerMin,
		maxKeys: defaultMaxRateLimitBuckets,
		buckets: make(map[string]rateWindow),
	}
}

func (l *ipRateLimiter) allow(ip string) bool {
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.buckets) > 2000 {
		l.pruneExpiredLocked(now)
	}
	if _, exists := l.buckets[ip]; !exists && len(l.buckets) >= l.maxKeys {
		l.evictOldestLocked()
	}
	win := l.buckets[ip]
	if now.After(win.resetAt) {
		win = rateWindow{count: 0, resetAt: now.Add(time.Minute)}
	}
	if win.count >= l.limit {
		return false
	}
	win.count++
	l.buckets[ip] = win
	return true
}

func (l *ipRateLimiter) pruneExpiredLocked(now time.Time) {
	for k, b := range l.buckets {
		if now.After(b.resetAt) {
			delete(l.buckets, k)
		}
	}
}

func (l *ipRateLimiter) evictOldestLocked() {
	var oldestKey string
	var oldestTime time.Time
	first := true
	for k, b := range l.buckets {
		if first || b.resetAt.Before(oldestTime) {
			oldestKey = k
			oldestTime = b.resetAt
			first = false
		}
	}
	if oldestKey != "" {
		delete(l.buckets, oldestKey)
	}
}
