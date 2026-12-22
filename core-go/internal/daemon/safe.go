package daemon

import (
	"context"
	"log/slog"
	"runtime/debug"
	"sync"
	"time"
)

const alertCooldown = 30 * time.Minute

var alertThrottle sync.Map

// runSafe executes fn and recovers panics so one buggy job cannot crash-loop the entire daemon.
func runSafe(logger *slog.Logger, label string, fn func()) {
	defer func() {
		if r := recover(); r != nil {
			if logger == nil {
				logger = slog.Default()
			}
			logger.Error("[DAEMON_PANIC_RECOVERED]",
				slog.String("job", label),
				slog.Any("panic", r),
				slog.String("stack", string(debug.Stack())),
			)
		}
	}()
	fn()
}

// sendRateLimitedAlert dispatches at most one Discord ops alert per key inside alertCooldown.
func sendRateLimitedAlert(ctx context.Context, d *cycleDeps, key, title, body string, isWarn bool) {
	if d == nil || d.discord == nil {
		return
	}
	now := time.Now()
	if prev, ok := alertThrottle.Load(key); ok {
		if ts, ok := prev.(time.Time); ok && now.Sub(ts) < alertCooldown {
			return
		}
	}
	alertThrottle.Store(key, now)
	alertCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	if err := d.discord.SendAlert(alertCtx, title, body, isWarn); err != nil {
		d.logger.Warn("[ALERT_SEND_FAILED]", slog.String("key", key), slog.String("err", err.Error()))
	}
}

// resetAlertThrottle clears throttle state (used in tests).
func resetAlertThrottle() {
	alertThrottle.Range(func(k, _ any) bool {
		alertThrottle.Delete(k)
		return true
	})
}
