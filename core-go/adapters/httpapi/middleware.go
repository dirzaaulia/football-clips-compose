package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"runtime/debug"
	"strconv"
	"strings"
	"time"
)

type statusRecorder struct {
	http.ResponseWriter
	status int
}

func (sr *statusRecorder) WriteHeader(code int) {
	sr.status = code
	sr.ResponseWriter.WriteHeader(code)
}

func (s *Server) withMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		reqID := newRequestID()
		w.Header().Set("X-Request-Id", reqID)
		r = r.WithContext(context.WithValue(r.Context(), reqIDKey{}, reqID))

		defer s.recoverPanic(w, r)

		if allowed, retrySec := s.allowRequest(clientIP(r), r.URL.Path); !allowed {
			s.httpErrors.Add(1)
			s.httpMetrics.record(http.StatusTooManyRequests, r.URL.Path, time.Since(start))
			w.Header().Set("Retry-After", strconv.Itoa(retrySec))
			writeError(w, r, http.StatusTooManyRequests, "RATE_LIMITED", "too many requests")
			return
		}
		s.httpRequests.Add(1)
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		if rec.status >= http.StatusBadRequest {
			s.httpErrors.Add(1)
		}
		s.httpMetrics.record(rec.status, r.URL.Path, time.Since(start))
	})
}

func (s *Server) allowRequest(ip, path string) (bool, int) {
	if isExemptInfraPath(path) {
		return true, 0
	}
	if ok, retry := s.limiter.allow(ip); !ok {
		return false, retry
	}
	if lim := s.routeLimiter(path); lim != nil {
		return lim.allow(ip)
	}
	return true, 0
}

func isExemptInfraPath(path string) bool {
	return path == "/livez" || path == "/readyz" || path == "/health" || path == "/metrics" ||
		path == "/v1/webhooks/revenuecat" || path == "/websub" || path == "/api/discord/interactions"
}

func (s *Server) routeLimiter(path string) *ipRateLimiter {
	switch {
	case path == "/v1/reports":
		return s.reportLimiter
	case path == "/v1/follows":
		return s.followLimiter
	case path == "/v1/auth/google" || strings.HasPrefix(path, "/v1/admin/"):
		return s.authLimiter
	case strings.HasPrefix(path, "/v1/matches/") && (strings.HasSuffix(path, "/poll") || strings.HasSuffix(path, "/motm")):
		return s.pollLimiter
	case strings.HasPrefix(path, "/v1/matches/") && strings.HasSuffix(path, "/tactics"):
		return s.tacticsLimiter
	case path == "/v1/analytics/events" || path == "/v1/crashes":
		return s.telemetryLimiter
	default:
		return nil
	}
}

func (s *Server) recoverPanic(w http.ResponseWriter, r *http.Request) {
	if rec := recover(); rec != nil {
		s.httpErrors.Add(1)
		s.logger.Error("[HTTP_PANIC]",
			slog.Any("panic", rec),
			slog.String("path", r.URL.Path),
			slog.String("stack", string(debug.Stack())),
		)
		writeError(w, r, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
	}
}
