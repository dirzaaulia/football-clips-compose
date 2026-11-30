package discord

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type fakeReportRepo struct {
	mu          sync.Mutex
	resolved    map[int64]string
	matchByID   map[int64]*domain.Match
	excludedIDs []string
}

func (f *fakeReportRepo) GetPendingHighlightReports(context.Context, int) ([]domain.HighlightReport, error) {
	return nil, nil
}
func (f *fakeReportRepo) MarkHighlightReportNotified(context.Context, int64, string) error {
	return nil
}
func (f *fakeReportRepo) MarkHighlightReportResolved(_ context.Context, reportID int64, status string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.resolved == nil {
		f.resolved = map[int64]string{}
	}
	f.resolved[reportID] = status
	return nil
}
func (f *fakeReportRepo) GetExcludedVideoIDsForMatch(context.Context, int64) ([]string, error) {
	return f.excludedIDs, nil
}
func (f *fakeReportRepo) GetMatchByID(_ context.Context, matchID int64) (*domain.Match, error) {
	return f.matchByID[matchID], nil
}

type fakeResyncer struct {
	mu          sync.Mutex
	called      bool
	excludedGot []string
	newVideoID  string
}

func (f *fakeResyncer) ResyncMatch(_ context.Context, match domain.Match, excluded []string) (*domain.MatchWaterfallTrace, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.called = true
	f.excludedGot = append([]string(nil), excluded...)
	return &domain.MatchWaterfallTrace{
		MatchID:       match.ID,
		Outcome:       "LINKED",
		LinkedVideoID: &f.newVideoID,
	}, nil
}

func TestSendHighlightReport(t *testing.T) {
	var gotAuth string
	var gotPayload discordMessagePayload
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotAuth = r.Header.Get("Authorization")
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &gotPayload)
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"id":"msg_12345"}`))
	}))
	defer srv.Close()

	client := NewClient("secret-token", "chan-99").WithBaseURL(srv.URL)
	msgID, err := client.SendHighlightReport(context.Background(), domain.HighlightReport{
		ID:              11,
		MatchID:         5501,
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Chelsea",
		CompetitionName: "Premier League",
		ReportedVideoID: "badVid123",
		Reason:          "wrong_match",
		Note:            "Shows Liverpool instead",
		CreatedAt:       time.Now().UTC(),
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if msgID != "msg_12345" {
		t.Fatalf("expected msg_12345, got %s", msgID)
	}
	if gotAuth != "Bot secret-token" {
		t.Fatalf("expected Bot auth header, got %s", gotAuth)
	}
	if len(gotPayload.Components) != 1 || len(gotPayload.Components[0].Components) != 2 {
		t.Fatalf("expected 1 action row with 2 buttons, got %+v", gotPayload.Components)
	}
	resyncID := gotPayload.Components[0].Components[0].CustomID
	if resyncID != "resync:11:5501:badVid123" {
		t.Fatalf("unexpected resync custom_id: %s", resyncID)
	}
}

func TestInteractionsHandler_Ed25519AndButtons(t *testing.T) {
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatalf("generate key: %v", err)
	}

	followupDone := make(chan string, 1)
	discordSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]string
		_ = json.NewDecoder(r.Body).Decode(&body)
		followupDone <- body["content"]
		w.WriteHeader(http.StatusOK)
	}))
	defer discordSrv.Close()

	repo := &fakeReportRepo{
		matchByID: map[int64]*domain.Match{
			100: {ID: 100, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", Season: 2026},
		},
	}
	resyncer := &fakeResyncer{newVideoID: "goodVid999"}
	client := NewClient("tok", "chan").WithBaseURL(discordSrv.URL)
	handler := NewInteractionsHandler(hex.EncodeToString(pub), client, repo, resyncer, nil, nil)

	t.Run("rejects invalid signature", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodPost, "/api/discord/interactions", strings.NewReader(`{"type":1}`))
		req.Header.Set("X-Signature-Timestamp", "12345")
		req.Header.Set("X-Signature-Ed25519", strings.Repeat("00", 64))
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, req)
		if rec.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", rec.Code)
		}
	})

	t.Run("accepts signed PING", func(t *testing.T) {
		rec := sendSignedInteraction(t, handler, priv, `{"type":1}`)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"type":1`) {
			t.Fatalf("expected type 1 pong, got %d %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("handles dismiss button", func(t *testing.T) {
		rec := sendSignedInteraction(t, handler, priv, `{"type":3,"data":{"custom_id":"dismiss:42"}}`)
		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rec.Code)
		}
		if repo.resolved[42] != "dismissed" {
			t.Fatalf("expected report 42 dismissed, got %q", repo.resolved[42])
		}
	})

	t.Run("handles resync button asynchronously", func(t *testing.T) {
		payload := `{"type":3,"application_id":"app1","token":"tok1","data":{"custom_id":"resync:7:100:badVid"}}`
		rec := sendSignedInteraction(t, handler, priv, payload)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"type":5`) {
			t.Fatalf("expected deferred type 5, got %d %s", rec.Code, rec.Body.String())
		}
		select {
		case msg := <-followupDone:
			if !strings.Contains(msg, "goodVid999") {
				t.Fatalf("expected followup with goodVid999, got %q", msg)
			}
		case <-time.After(3 * time.Second):
			t.Fatal("timed out waiting for async resync followup")
		}
	})
}

func sendSignedInteraction(t *testing.T, h http.Handler, priv ed25519.PrivateKey, body string) *httptest.ResponseRecorder {
	t.Helper()
	ts := strconv.FormatInt(time.Now().Unix(), 10)
	sig := ed25519.Sign(priv, append([]byte(ts), []byte(body)...))
	req := httptest.NewRequest(http.MethodPost, "/api/discord/interactions", bytes.NewBufferString(body))
	req.Header.Set("X-Signature-Timestamp", ts)
	req.Header.Set("X-Signature-Ed25519", hex.EncodeToString(sig))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}
