package httpapi

import (
	"sync"
	"time"
)

type ipRateLimiter struct {
	mu      sync.Mutex
	limit   int
	buckets map[string]rateWindow
}

type rateWindow struct {
	count   int
	resetAt time.Time
}

func newIPRateLimiter(limitPerMin int) *ipRateLimiter {
	return &ipRateLimiter{limit: limitPerMin, buckets: make(map[string]rateWindow)}
}

func (l *ipRateLimiter) allow(ip string) bool {
	now := time.Now()
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.buckets) > 2000 {
		for k, b := range l.buckets {
			if now.After(b.resetAt) {
				delete(l.buckets, k)
			}
		}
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
