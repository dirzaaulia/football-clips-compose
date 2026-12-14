package httpapi

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type apiKeyCtxKey struct{}

type cachedKeyEntry struct {
	rec       *domain.APIKeyRecord
	expiresAt time.Time
}

type keyRPMBucket struct {
	windowStart time.Time
	count       int
}

type keyDayCounter struct {
	dateUTC string
	count   int
}

type apiKeyManager struct {
	repo       ports.APIKeyRepository
	cacheMu    sync.RWMutex
	cache      map[string]cachedKeyEntry
	limMu      sync.Mutex
	rpmBuckets map[string]*keyRPMBucket
	dayCounts  map[string]*keyDayCounter
}

func newAPIKeyManager(repo ports.APIKeyRepository) *apiKeyManager {
	return &apiKeyManager{
		repo:       repo,
		cache:      make(map[string]cachedKeyEntry),
		rpmBuckets: make(map[string]*keyRPMBucket),
		dayCounts:  make(map[string]*keyDayCounter),
	}
}

func hashAPIKey(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func generateRawAPIKey() (raw string, prefix string, hash string, err error) {
	var b [24]byte
	if _, err = rand.Read(b[:]); err != nil {
		return "", "", "", fmt.Errorf("generate api key: %w", err)
	}
	raw = "fc_live_" + hex.EncodeToString(b[:])
	prefix = raw[:14]
	hash = hashAPIKey(raw)
	return raw, prefix, hash, nil
}

func extractAPIKey(r *http.Request) string {
	if k := strings.TrimSpace(r.Header.Get("X-API-Key")); k != "" {
		return k
	}
	auth := strings.TrimSpace(r.Header.Get("Authorization"))
	if strings.HasPrefix(strings.ToLower(auth), "bearer ") {
		tok := strings.TrimSpace(auth[7:])
		if strings.HasPrefix(tok, "fc_live_") {
			return tok
		}
	}
	return ""
}

func (m *apiKeyManager) invalidateHash(keyHash string) {
	m.cacheMu.Lock()
	delete(m.cache, keyHash)
	m.cacheMu.Unlock()
}

func (m *apiKeyManager) invalidateAll() {
	m.cacheMu.Lock()
	m.cache = make(map[string]cachedKeyEntry)
	m.cacheMu.Unlock()
}

func (m *apiKeyManager) lookup(ctx context.Context, raw string) (*domain.APIKeyRecord, error) {
	h := hashAPIKey(raw)
	now := time.Now()
	m.cacheMu.RLock()
	ent, ok := m.cache[h]
	m.cacheMu.RUnlock()
	if ok && now.Before(ent.expiresAt) {
		return ent.rec, nil
	}
	rec, err := m.repo.LookupAPIKeyByHash(ctx, h)
	if err != nil {
		return nil, err
	}
	m.cacheMu.Lock()
	m.cache[h] = cachedKeyEntry{rec: rec, expiresAt: now.Add(30 * time.Second)}
	m.cacheMu.Unlock()
	return rec, nil
}

func (m *apiKeyManager) checkAndConsume(rec *domain.APIKeyRecord) (allowed bool, retrySec int, rpmRem int, dayRem int, resetUnix int64) {
	now := time.Now().UTC()
	today := now.Format("2006-01-02")

	m.limMu.Lock()
	defer m.limMu.Unlock()

	b, ok := m.rpmBuckets[rec.ID]
	if !ok || now.Sub(b.windowStart) >= time.Minute {
		b = &keyRPMBucket{windowStart: now, count: 0}
		m.rpmBuckets[rec.ID] = b
	}
	resetUnix = b.windowStart.Add(time.Minute).Unix()
	dc, ok := m.dayCounts[rec.ID]
	if !ok || dc.dateUTC != today {
		dc = &keyDayCounter{dateUTC: today, count: rec.TodayRequests}
		m.dayCounts[rec.ID] = dc
	} else if rec.TodayRequests > dc.count {
		dc.count = rec.TodayRequests
	}

	if rec.RPMLimit > 0 && b.count >= rec.RPMLimit {
		sec := int(b.windowStart.Add(time.Minute).Sub(now).Seconds()) + 1
		if sec < 1 {
			sec = 1
		}
		return false, sec, 0, maxInt(0, rec.DailyQuota-dc.count), resetUnix
	}
	if rec.DailyQuota > 0 && dc.count >= rec.DailyQuota {
		nextDay := time.Date(now.Year(), now.Month(), now.Day()+1, 0, 0, 0, 0, time.UTC)
		return false, int(nextDay.Sub(now).Seconds()) + 1, maxInt(0, rec.RPMLimit-b.count), 0, resetUnix
	}
	b.count++
	dc.count++
	return true, 0, maxInt(0, rec.RPMLimit-b.count), maxInt(0, rec.DailyQuota-dc.count), resetUnix
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

func ipAllowedForKey(ip string, allowlist []string) bool {
	if len(allowlist) == 0 {
		return true
	}
	for _, a := range allowlist {
		if strings.TrimSpace(a) == ip {
			return true
		}
	}
	return false
}

func (s *Server) requireCommercialAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if s.isFirstPartyClient(r) {
			next(w, r)
			return
		}
		rec, ok := s.authenticateAPIKey(w, r)
		if !ok {
			return
		}
		ip := clientIP(r)
		if !ipAllowedForKey(ip, rec.AllowedIPs) {
			writeError(w, r, http.StatusForbidden, "IP_NOT_ALLOWED", "client ip not in key allowlist")
			return
		}
		allowed, retrySec, rpmRem, dayRem, resetUnix := s.keyManager.checkAndConsume(rec)
		setRateLimitHeaders(w, rec, rpmRem, dayRem, resetUnix)
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(retrySec))
			s.recordCommercialUsage(rec.ID, ip, r, http.StatusTooManyRequests, 0)
			writeError(w, r, http.StatusTooManyRequests, "QUOTA_OR_RATE_EXCEEDED", "rate limit or daily quota exceeded")
			return
		}
		start := time.Now()
		recWriter := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		ctx := context.WithValue(r.Context(), apiKeyCtxKey{}, rec)
		next(recWriter, r.WithContext(ctx))
		s.recordCommercialUsage(rec.ID, ip, r, recWriter.status, int(time.Since(start).Milliseconds()))
	}
}

// isFirstPartyClient reports whether the request carries the first-party app key.
func (s *Server) isFirstPartyClient(r *http.Request) bool {
	if s.cfg.FirstPartyClientKey == "" {
		return false
	}
	appKey := strings.TrimSpace(r.Header.Get("X-App-Client"))
	return appKey != "" && subtle.ConstantTimeCompare([]byte(appKey), []byte(s.cfg.FirstPartyClientKey)) == 1
}

// authenticateAPIKey resolves and validates the request's API key, writing the
// error response and returning ok=false when the key is missing or unusable.
func (s *Server) authenticateAPIKey(w http.ResponseWriter, r *http.Request) (*domain.APIKeyRecord, bool) {
	if s.keyManager == nil {
		writeError(w, r, http.StatusServiceUnavailable, "API_KEYS_UNAVAILABLE", "api key store unavailable")
		return nil, false
	}
	raw := extractAPIKey(r)
	if raw == "" {
		writeError(w, r, http.StatusUnauthorized, "API_KEY_REQUIRED", "provide X-API-Key header")
		return nil, false
	}
	rec, err := s.keyManager.lookup(r.Context(), raw)
	switch {
	case err != nil:
		writeError(w, r, http.StatusInternalServerError, "AUTH_LOOKUP_FAILED", "failed to validate api key")
	case rec == nil || rec.Status == "REVOKED":
		writeError(w, r, http.StatusUnauthorized, "INVALID_API_KEY", "invalid or revoked api key")
	case rec.Status == "SUSPENDED":
		writeError(w, r, http.StatusForbidden, "API_KEY_SUSPENDED", "api key suspended: "+rec.SuspendReason)
	case rec.ExpiresAt != nil && time.Now().UTC().After(*rec.ExpiresAt):
		writeError(w, r, http.StatusUnauthorized, "API_KEY_EXPIRED", "api key expired")
	default:
		return rec, true
	}
	return nil, false
}

func setRateLimitHeaders(w http.ResponseWriter, rec *domain.APIKeyRecord, rpmRem, dayRem int, resetUnix int64) {
	w.Header().Set("X-RateLimit-Limit", strconv.Itoa(rec.RPMLimit))
	w.Header().Set("X-RateLimit-Remaining", strconv.Itoa(rpmRem))
	w.Header().Set("X-RateLimit-Reset", strconv.FormatInt(resetUnix, 10))
	w.Header().Set("X-Quota-Daily-Limit", strconv.Itoa(rec.DailyQuota))
	w.Header().Set("X-Quota-Daily-Remaining", strconv.Itoa(dayRem))
}
