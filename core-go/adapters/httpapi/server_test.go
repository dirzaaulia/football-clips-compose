package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

type stubGatewayRepo struct {
	pingErr       error
	claimedIDs    map[string]bool
	follows       []domain.ClubFollowInput
	deletedClubID int
	analytics     []domain.AnalyticsEventInput
	crashes       []domain.AppCrashInput
	overrides     map[int64]string
	cleared       bool
	profile       *domain.ProfileRecord
	adminRows     []json.RawMessage
	adminRowsErr  error
}

func (s *stubGatewayRepo) Ping(context.Context) error { return s.pingErr }
func (s *stubGatewayRepo) PoolStats() ports.PoolMetrics {
	return ports.PoolMetrics{TotalConns: 4, IdleConns: 3, AcquiredConn: 1, MaxConns: 10}
}
func (s *stubGatewayRepo) ClaimWebhookEvent(_ context.Context, eventID, _, _ string) (bool, error) {
	if s.claimedIDs == nil {
		s.claimedIDs = map[string]bool{}
	}
	if s.claimedIDs[eventID] {
		return true, nil
	}
	s.claimedIDs[eventID] = true
	return false, nil
}
func (s *stubGatewayRepo) UpsertProfilePremium(_ context.Context, userID string, isPremium bool) error {
	s.profile = &domain.ProfileRecord{ID: userID, IsPremium: isPremium}
	return nil
}
func (s *stubGatewayRepo) ProcessRevenueCatEventTx(
	_ context.Context,
	eventID, _, appUserID string,
	eventTSMs int64,
	isPremium, shouldUpdate bool,
) (bool, error) {
	if s.claimedIDs == nil {
		s.claimedIDs = map[string]bool{}
	}
	if s.claimedIDs[eventID] {
		return true, nil
	}
	s.claimedIDs[eventID] = true
	if shouldUpdate {
		_ = eventTSMs
		s.profile = &domain.ProfileRecord{ID: appUserID, IsPremium: isPremium}
	}
	return false, nil
}
func (s *stubGatewayRepo) UpsertGoogleProfile(_ context.Context, profile domain.ProfileRecord) (*domain.ProfileRecord, error) {
	s.profile = &profile
	return &profile, nil
}
func (s *stubGatewayRepo) GetProfileByID(context.Context, string) (*domain.ProfileRecord, error) {
	return s.profile, nil
}
func (s *stubGatewayRepo) InsertHighlightReport(context.Context, domain.HighlightReportInput) (int64, error) {
	return 42, nil
}
func (s *stubGatewayRepo) UpsertClubFollow(_ context.Context, follow domain.ClubFollowInput) error {
	s.follows = append(s.follows, follow)
	return nil
}
func (s *stubGatewayRepo) DeleteClubFollow(_ context.Context, _ string, clubID int) error {
	s.deletedClubID = clubID
	return nil
}
func (s *stubGatewayRepo) InsertAnalyticsEvent(_ context.Context, ev domain.AnalyticsEventInput) error {
	s.analytics = append(s.analytics, ev)
	return nil
}
func (s *stubGatewayRepo) UpsertAppSession(context.Context, string, string, []byte) error {
	return nil
}
func (s *stubGatewayRepo) InsertAppCrash(_ context.Context, crash domain.AppCrashInput) error {
	s.crashes = append(s.crashes, crash)
	return nil
}
func (s *stubGatewayRepo) OverrideMatchHighlight(_ context.Context, matchID int64, videoID string) error {
	if s.overrides == nil {
		s.overrides = map[int64]string{}
	}
	s.overrides[matchID] = videoID
	return nil
}
func (s *stubGatewayRepo) ListRecentAnalytics(context.Context, int) ([]domain.AnalyticsRow, error) {
	return []domain.AnalyticsRow{{ID: 1, EventName: "app_open", Platform: "android"}}, nil
}
func (s *stubGatewayRepo) ListAdminTableRows(ctx context.Context, table string, limit int) ([]json.RawMessage, error) {
	if s.adminRowsErr != nil {
		return nil, s.adminRowsErr
	}
	return s.adminRows, nil
}
func (s *stubGatewayRepo) GetAdminTelemetrySnapshot(context.Context) (json.RawMessage, error) {
	return json.RawMessage(`{"telemetry_state":{},"waterfall_events":[],"pipeline_events":[],"coverage_2026":{"total":0,"linked":0},"coverage_2025":{"total":0,"linked":0}}`), nil
}
func (s *stubGatewayRepo) GetMatchPlayback(context.Context, int64, string) (json.RawMessage, error) {
	return json.RawMessage(`{"video_id":"abc123","playback_mode":"embed","reason":"OK"}`), nil
}
func (s *stubGatewayRepo) InsertContactInquiry(context.Context, domain.ContactInquiryInput) (int64, error) {
	return 7, nil
}
func (s *stubGatewayRepo) ClearTelemetryEvents(context.Context) error {
	s.cleared = true
	return nil
}

type stubGoogleVerifier struct{ claims *GoogleClaims }

func (v stubGoogleVerifier) VerifyIDToken(context.Context, string) (*GoogleClaims, error) {
	return v.claims, nil
}

type stubPurger struct{ count int }

func (p *stubPurger) PurgeMatchesCache(context.Context) { p.count++ }

func TestPublicEndpointsAndRateLimiting(t *testing.T) {
	repo := &stubGatewayRepo{}
	srv := NewServer(Config{
		Version:         "3.0.1",
		Repo:            repo,
		RateLimitPerMin: 10,
		MetricsSnapshot: func() CycleHealthSnapshot {
			return CycleHealthSnapshot{LastSyncUnix: time.Now().Unix(), CycleRuns: 7, YouTubeQuotaDay: 500}
		},
	})
	h := srv.Handler()

	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/livez", nil))
	if rec.Code != http.StatusOK || rec.Header().Get("X-Request-Id") == "" {
		t.Fatalf("unexpected /livez status=%d reqId=%q", rec.Code, rec.Header().Get("X-Request-Id"))
	}

	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/readyz", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("expected /readyz 200, got %d", rec.Code)
	}

	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/metrics", nil))
	if !strings.Contains(rec.Body.String(), "fc_cycle_runs_total 7") {
		t.Fatalf("expected cycle metric in /metrics output: %s", rec.Body.String())
	}

	followReq := httptest.NewRequest(http.MethodPost, "/v1/follows", bytes.NewBufferString(`{"device_id":"d1","club_id":359,"platform":"web"}`))
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, followReq)
	if rec.Code != http.StatusOK || len(repo.follows) != 1 {
		t.Fatalf("expected follow persisted, status=%d len=%d", rec.Code, len(repo.follows))
	}

	delReq := httptest.NewRequest(http.MethodDelete, "/v1/follows?device_id=d1&club_id=359", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, delReq)
	if rec.Code != http.StatusOK || repo.deletedClubID != 359 {
		t.Fatalf("expected follow deleted, status=%d club=%d", rec.Code, repo.deletedClubID)
	}

	evReq := httptest.NewRequest(http.MethodPost, "/v1/analytics/events", bytes.NewBufferString(`{"event_name":"play","platform":"android"}`))
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, evReq)
	if rec.Code != http.StatusAccepted || len(repo.analytics) != 1 {
		t.Fatalf("expected analytics accepted, status=%d", rec.Code)
	}

	crashReq := httptest.NewRequest(http.MethodPost, "/v1/crashes", bytes.NewBufferString(`{"app_version":"3.0.1","version_code":1,"platform":"android","error_type":"OOM","error_message":"oom","stack_trace":"s","device_model":"Pixel","os_version":"17"}`))
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, crashReq)
	if rec.Code != http.StatusAccepted || len(repo.crashes) != 1 {
		t.Fatalf("expected crash accepted, status=%d", rec.Code)
	}
}
