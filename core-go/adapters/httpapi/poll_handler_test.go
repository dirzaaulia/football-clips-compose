package httpapi

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestMatchPollAndMotmEndpoints(t *testing.T) {
	srv := NewServer(Config{Version: "3.0.1", RateLimitPerMin: 60})
	h := srv.Handler()

	req := httptest.NewRequest(http.MethodPost, "/v1/matches/401879255/poll", bytes.NewBufferString(`{"choice":"home","device_id":"dev-1"}`))
	req.Header.Set("X-Real-IP", "10.0.0.1")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on first vote, got %d body=%s", rec.Code, rec.Body.String())
	}

	var first domain.MatchPollSummary
	if err := json.NewDecoder(rec.Body).Decode(&first); err != nil {
		t.Fatalf("decode poll response: %v", err)
	}
	if first.HomeVotes != 1 || first.TotalVotes != 1 || first.HomePct != 100 || first.AlreadyVoted {
		t.Fatalf("unexpected first tally: %+v", first)
	}

	dupReq := httptest.NewRequest(http.MethodPost, "/v1/matches/401879255/poll", bytes.NewBufferString(`{"choice":"away","device_id":"dev-1"}`))
	dupReq.Header.Set("X-Real-IP", "10.0.0.1")
	dupRec := httptest.NewRecorder()
	h.ServeHTTP(dupRec, dupReq)
	if dupRec.Code != http.StatusOK {
		t.Fatalf("expected 200 idempotent response on duplicate vote, got %d", dupRec.Code)
	}
	var dup domain.MatchPollSummary
	_ = json.NewDecoder(dupRec.Body).Decode(&dup)
	if !dup.AlreadyVoted || dup.HomeVotes != 1 || dup.AwayVotes != 0 {
		t.Fatalf("expected duplicate vote blocked, got %+v", dup)
	}

	motmReq := httptest.NewRequest(http.MethodPost, "/v1/matches/401879255/motm", bytes.NewBufferString(`{"player_id":"p2","player_name":"Bukayo Saka","device_id":"dev-1"}`))
	motmReq.Header.Set("X-Real-IP", "10.0.0.1")
	motmRec := httptest.NewRecorder()
	h.ServeHTTP(motmRec, motmReq)
	if motmRec.Code != http.StatusCreated {
		t.Fatalf("expected 201 on motm vote, got %d", motmRec.Code)
	}

	getRec := httptest.NewRecorder()
	getReq := httptest.NewRequest(http.MethodGet, "/v1/matches/401879255/poll", nil)
	getReq.Header.Set("X-Real-IP", "10.0.0.1")
	getReq.Header.Set("X-Device-Id", "dev-1")
	h.ServeHTTP(getRec, getReq)
	if getRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on poll read, got %d", getRec.Code)
	}
	var loaded domain.MatchPollSummary
	_ = json.NewDecoder(getRec.Body).Decode(&loaded)
	if len(loaded.MotmCandidates) != 1 || loaded.MotmCandidates[0].PlayerName != "Bukayo Saka" {
		t.Fatalf("expected motm candidate Saka in GET /poll summary, got %+v", loaded)
	}
}
