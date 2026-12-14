package httpapi

import (
	"context"
	"log/slog"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type abuseWindow struct {
	ipHits      map[string]time.Time
	deepPages   []time.Time
	recentCodes []statusSample
	lastAlertAt map[string]time.Time
}

type statusSample struct {
	at   time.Time
	code int
}

type abuseDetector struct {
	repo    ports.APIKeyRepository
	keys    *apiKeyManager
	logger  *slog.Logger
	onAbuse func(ev domain.APIAbuseEvent)
	ch      chan domain.APIUsageEvent
	mu      sync.Mutex
	windows map[string]*abuseWindow
}

func newAbuseDetector(repo ports.APIKeyRepository, keys *apiKeyManager, logger *slog.Logger, onAbuse func(domain.APIAbuseEvent)) *abuseDetector {
	d := &abuseDetector{
		repo: repo, keys: keys, logger: logger, onAbuse: onAbuse,
		ch: make(chan domain.APIUsageEvent, 2048), windows: make(map[string]*abuseWindow),
	}
	if repo != nil {
		go d.runLoop()
	}
	return d
}

func (s *Server) recordCommercialUsage(keyID, ip string, r *http.Request, statusCode, latencyMs int) {
	if s.abuse == nil {
		return
	}
	ua := r.UserAgent()
	if len(ua) > 160 {
		ua = ua[:160]
	}
	ev := domain.APIUsageEvent{
		KeyID: keyID, ClientIP: ip, IPPrefix: extractIPPrefix(ip), UserAgent: ua,
		Method: r.Method, Path: r.URL.Path, Query: r.URL.RawQuery,
		StatusCode: statusCode, LatencyMs: latencyMs, CreatedAt: time.Now().UTC(),
	}
	select {
	case s.abuse.ch <- ev:
	default:
	}
}

func extractIPPrefix(raw string) string {
	ip := net.ParseIP(strings.TrimSpace(raw))
	if ip == nil {
		return raw
	}
	if v4 := ip.To4(); v4 != nil {
		return v4.Mask(net.CIDRMask(24, 32)).String()
	}
	return ip.Mask(net.CIDRMask(48, 128)).String()
}

func (d *abuseDetector) runLoop() {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	buf := make([]domain.APIUsageEvent, 0, 64)
	flush := func() {
		if len(buf) == 0 {
			return
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		if err := d.repo.FlushAPIUsage(ctx, buf); err != nil && d.logger != nil {
			d.logger.Warn("[API_USAGE_FLUSH_ERR]", slog.String("err", err.Error()))
		}
		cancel()
		buf = buf[:0]
	}
	for {
		select {
		case ev := <-d.ch:
			d.evaluateEvent(ev)
			buf = append(buf, ev)
			if len(buf) >= 64 {
				flush()
			}
		case <-ticker.C:
			flush()
		}
	}
}

func (d *abuseDetector) evaluateEvent(ev domain.APIUsageEvent) {
	d.mu.Lock()
	w := d.windowFor(ev.KeyID)
	trigger := w.observe(ev)
	d.mu.Unlock()
	if trigger != nil {
		d.handleTrigger(*trigger)
	}
}

// windowFor returns (creating if needed) the sliding window for a key. Caller holds d.mu.
func (d *abuseDetector) windowFor(keyID string) *abuseWindow {
	w, ok := d.windows[keyID]
	if !ok {
		w = &abuseWindow{ipHits: make(map[string]time.Time), lastAlertAt: make(map[string]time.Time)}
		d.windows[keyID] = w
	}
	return w
}

// observe records ev in the window and returns the first abuse rule it trips, if any.
func (w *abuseWindow) observe(ev domain.APIUsageEvent) *domain.APIAbuseEvent {
	now := ev.CreatedAt
	ipCut := now.Add(-10 * time.Minute)
	if ev.IPPrefix != "" {
		w.ipHits[ev.IPPrefix] = now
	}
	for pfx, ts := range w.ipHits {
		if ts.Before(ipCut) {
			delete(w.ipHits, pfx)
		}
	}
	if isDeepPageQuery(ev.Query) {
		w.deepPages = append(w.deepPages, now)
	}
	w.deepPages = filterTimesAfter(w.deepPages, now.Add(-2*time.Minute))
	w.recentCodes = filterSamplesAfter(append(w.recentCodes, statusSample{at: now, code: ev.StatusCode}), ipCut)
	return w.matchRule(ev, now)
}

func (w *abuseWindow) matchRule(ev domain.APIUsageEvent, now time.Time) *domain.APIAbuseEvent {
	ipCount, deepCount := len(w.ipHits), len(w.deepPages)
	errRatio, totalSamples := computeErrorRatio(w.recentCodes)
	var rule, severity, action string
	var details map[string]any
	switch {
	case ipCount > 5 && canAlert(w.lastAlertAt, "KEY_SHARING_MULTI_IP", now):
		rule, severity, action = "KEY_SHARING_MULTI_IP", "CRITICAL", "AUTO_SUSPENDED"
		details = map[string]any{"distinct_subnets_10m": ipCount, "latest_ip": ev.ClientIP}
	case deepCount > 30 && canAlert(w.lastAlertAt, "SCRAPING_DEEP_PAGINATION", now):
		rule, severity, action = "SCRAPING_DEEP_PAGINATION", "CRITICAL", "AUTO_SUSPENDED"
		details = map[string]any{"deep_page_hits_2m": deepCount, "path": ev.Path}
	case totalSamples >= 50 && errRatio > 0.30 && canAlert(w.lastAlertAt, "HIGH_ERROR_RATIO", now):
		rule, severity, action = "HIGH_ERROR_RATIO", "WARN", "LOGGED"
		details = map[string]any{"error_ratio": errRatio, "samples_10m": totalSamples}
	default:
		return nil
	}
	w.lastAlertAt[rule] = now
	return &domain.APIAbuseEvent{
		KeyID: ev.KeyID, RuleCode: rule, Severity: severity,
		Details: details, ActionTaken: action, CreatedAt: now,
	}
}

func (d *abuseDetector) handleTrigger(ev domain.APIAbuseEvent) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if ev.ActionTaken == "AUTO_SUSPENDED" {
		_ = d.repo.UpdateAPIKeyStatus(ctx, ev.KeyID, "SUSPENDED", "Auto-suspended: "+ev.RuleCode)
		if d.keys != nil {
			d.keys.invalidateAll()
		}
	}
	_ = d.repo.RecordAPIAbuse(ctx, ev)
	if d.logger != nil {
		d.logger.Warn("[API_ABUSE_DETECTED]", slog.String("key_id", ev.KeyID), slog.String("rule", ev.RuleCode), slog.String("action", ev.ActionTaken))
	}
	if d.onAbuse != nil {
		d.onAbuse(ev)
	}
}

func isDeepPageQuery(rawQuery string) bool {
	for _, part := range strings.Split(rawQuery, "&") {
		if strings.HasPrefix(part, "page=") {
			if p, err := strconv.Atoi(strings.TrimPrefix(part, "page=")); err == nil && p >= 5 {
				return true
			}
		}
	}
	return false
}

func filterTimesAfter(in []time.Time, cut time.Time) []time.Time {
	out := in[:0]
	for _, t := range in {
		if !t.Before(cut) {
			out = append(out, t)
		}
	}
	return out
}

func filterSamplesAfter(in []statusSample, cut time.Time) []statusSample {
	out := in[:0]
	for _, s := range in {
		if !s.at.Before(cut) {
			out = append(out, s)
		}
	}
	return out
}

func computeErrorRatio(samples []statusSample) (float64, int) {
	if len(samples) == 0 {
		return 0, 0
	}
	errs := 0
	for _, s := range samples {
		if s.code == 429 || (s.code >= 400 && s.code < 500) {
			errs++
		}
	}
	return float64(errs) / float64(len(samples)), len(samples)
}

func canAlert(last map[string]time.Time, rule string, now time.Time) bool {
	ts, ok := last[rule]
	return !ok || now.Sub(ts) > 15*time.Minute
}
