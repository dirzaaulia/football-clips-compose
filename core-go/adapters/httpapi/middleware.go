package httpapi

import (
	"context"
	"log/slog"
	"net/http"
	"runtime/debug"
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
		reqID := newRequestID()
		w.Header().Set("X-Request-Id", reqID)
		r = r.WithContext(context.WithValue(r.Context(), reqIDKey{}, reqID))

		defer s.recoverPanic(w, r)

		ip := clientIP(r)
		if !s.allowRequest(ip, r.URL.Path) {
			s.httpErrors.Add(1)
			writeError(w, r, http.StatusTooManyRequests, "RATE_LIMITED", "too many requests")
			return
		}
		s.httpRequests.Add(1)
		rec := &statusRecorder{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rec, r)
		if rec.status >= http.StatusBadRequest {
			s.httpErrors.Add(1)
		}
	})
}

func (s *Server) allowRequest(ip, path string) bool {
	if !s.limiter.allow(ip) {
		return false
	}
	if path == "/v1/reports" && s.reportLimiter != nil {
		return s.reportLimiter.allow(ip)
	}
	if path == "/v1/follows" && s.followLimiter != nil {
		return s.followLimiter.allow(ip)
	}
	return true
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
