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
	reportByID  map[int64]*domain.HighlightReport
	matchByID   map[int64]*domain.Match
	excludedIDs []string
}

func (f *fakeReportRepo) GetPendingHighlightReports(context.Context, int) ([]domain.HighlightReport, error) {
	return nil, nil
}
func (f *fakeReportRepo) GetHighlightReportByID(_ context.Context, reportID int64) (*domain.HighlightReport, error) {
	return f.reportByID[reportID], nil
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
		MatchID:               match.ID,
		ChannelsSearched:      []string{"@Arsenal", "@ChelseaFC"},
		Candidates:            []domain.VideoCandidate{{VideoID: f.newVideoID}},
		Outcome:               "LINKED",
		LinkedVideoID:         &f.newVideoID,
		GlobalWatchabilityPct: 100.0,
		DurationMs:            420,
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

	kickoff := time.Date(2026, 12, 1, 20, 0, 0, 0, time.UTC)
	hScore, aScore := 2, 1
	client := NewClient("secret-token", "chan-99").WithBaseURL(srv.URL)
	msgID, err := client.SendHighlightReport(context.Background(), domain.HighlightReport{
		ID:              11,
		MatchID:         5501,
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Chelsea",
		CompetitionName: "Premier League",
		CompetitionID:   "PL",
		Season:          2026,
		MatchUTCDate:    &kickoff,
		MatchStatus:     "FINISHED",
		HomeScore:       &hScore,
		AwayScore:       &aScore,
		ReportedVideoID: "badVid123",
		PrimaryVideoID:  "badVid123",
		PrimaryRegionInfo: &domain.RegionInfo{
			WatchabilityPct: 100,
		},
		Reason:    "wrong_match",
		Note:      "Shows Liverpool instead",
		CreatedAt: time.Now().UTC(),
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if msgID != "msg_12345" || gotAuth != "Bot secret-token" {
		t.Fatalf("unexpected msg/auth: %s / %s", msgID, gotAuth)
	}
	if len(gotPayload.Components) != 1 || len(gotPayload.Components[0].Components) != 3 {
		t.Fatalf("expected 1 action row with 3 buttons, got %+v", gotPayload.Components)
	}
	embed := gotPayload.Embeds[0]
	if embed.Color != colorCurrentSeason {
		t.Fatalf("expected Volt Lime color %x, got %x", colorCurrentSeason, embed.Color)
	}
	if gotPayload.Components[0].Components[2].URL != "https://fc.dirzaaulia.com/match/5501" {
		t.Fatalf("unexpected match centre URL: %+v", gotPayload.Components[0].Components[2])
	}
	if embed.Fields[0].Value != "Current Season (2026/27)" || !strings.HasPrefix(embed.Fields[1].Value, "<t:") || embed.Fields[3].Value != "2 - 1 (FINISHED)" {
		t.Fatalf("expected rich fields in embed, got %+v", embed.Fields)
	}

	archivePayload := buildReportMessagePayload(domain.HighlightReport{
		ID: 12, MatchID: 99, Season: 2024, CreatedAt: time.Now().UTC(),
	})
	if archivePayload.Embeds[0].Color != colorArchiveSeason {
		t.Fatalf("expected Amber archive color %x, got %x", colorArchiveSeason, archivePayload.Embeds[0].Color)
	}
}

func TestInteractionsHandler_InPlaceEdits(t *testing.T) {
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatalf("generate key: %v", err)
	}

	followupDone := make(chan discordMessagePayload, 1)
	discordSrv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body discordMessagePayload
		_ = json.NewDecoder(r.Body).Decode(&body)
		followupDone <- body
		w.WriteHeader(http.StatusOK)
	}))
	defer discordSrv.Close()

	repo := &fakeReportRepo{
		reportByID: map[int64]*domain.HighlightReport{
			42: {ID: 42, MatchID: 100, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", Season: 2026, ReportedVideoID: "v0"},
		},
		matchByID: map[int64]*domain.Match{
			100: {ID: 100, HomeTeamName: "Arsenal", AwayTeamName: "Chelsea", Season: 2026},
		},
	}
	resyncer := &fakeResyncer{newVideoID: "goodVid999"}
	client := NewClient("tok", "chan").WithBaseURL(discordSrv.URL)
	handler := NewInteractionsHandler(hex.EncodeToString(pub), client, repo, resyncer, nil, nil)

	t.Run("handles dismiss with in-place type 7 update", func(t *testing.T) {
		rec := sendSignedInteraction(t, handler, priv, `{"type":3,"data":{"custom_id":"dismiss:42"}}`)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"type":7`) {
			t.Fatalf("expected type 7 in-place update, got %d %s", rec.Code, rec.Body.String())
		}
		if repo.resolved[42] != "dismissed" || !strings.Contains(rec.Body.String(), `"disabled":true`) {
			t.Fatalf("expected disabled dismiss buttons, got %s", rec.Body.String())
		}
	})

	t.Run("handles resync with type 6 deferred edit and waterfall embed", func(t *testing.T) {
		payload := `{"type":3,"application_id":"app1","token":"tok1","data":{"custom_id":"resync:42:100:badVid"}}`
		rec := sendSignedInteraction(t, handler, priv, payload)
		if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"type":6`) {
			t.Fatalf("expected deferred type 6, got %d %s", rec.Code, rec.Body.String())
		}
		select {
		case edited := <-followupDone:
			raw, _ := json.Marshal(edited)
			if len(edited.Embeds) != 1 || !strings.Contains(string(raw), "Resync Waterfall Trace") || !strings.Contains(string(raw), "goodVid999") {
				t.Fatalf("expected updated embed with waterfall trace and goodVid999, got %s", string(raw))
			}
		case <-time.After(3 * time.Second):
			t.Fatal("timed out waiting for async resync edit")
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

func TestBuildReportMessagePayload_IncludesVerificationAndGreenDismiss(t *testing.T) {
	rep := domain.HighlightReport{
		ID:              55,
		MatchID:         999,
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Chelsea",
		ReportedVideoID: "ok123",
		Reason:          "wrong_match",
		CreatedAt:       time.Now().UTC(),
		Verification: &domain.ReportVerification{
			Status:        "quorum_escalation",
			Playable:      true,
			TitleMatched:  true,
			YouTubeTitle:  "Arsenal 3-1 Chelsea | Highlights",
			YouTubeAuthor: "Arsenal",
			ReporterCount: 2,
		},
	}
	payload := buildReportMessagePayload(rep)
	raw, _ := json.Marshal(payload)
	s := string(raw)
	if !strings.Contains(s, "Auto-Check Verdict") || !strings.Contains(s, "Arsenal 3-1 Chelsea | Highlights") {
		t.Fatalf("expected verification metadata in embed, got %s", s)
	}
	if payload.Components[0].Components[1].Style != 3 || payload.Components[0].Components[1].Label != "Dismiss (Keep Video)" {
		t.Fatalf("expected green Dismiss (Keep Video) button, got %+v", payload.Components[0].Components[1])
	}
}
