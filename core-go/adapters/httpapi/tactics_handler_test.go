package httpapi

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

type stubHttpTacticsProvider struct{}

func (stubHttpTacticsProvider) FetchRawTactics(
	_ context.Context,
	matchID int64,
	compCode string,
	_ string,
	_ bool,
	_ *domain.Match,
) (*domain.RawTacticsInput, error) {
	return &domain.RawTacticsInput{
		MatchID:         matchID,
		CompetitionCode: compCode,
		Status:          "IN_PLAY",
		HomeTeam:        domain.TacticsTeamMeta{ID: "1", Name: "Arsenal", Color: "#EF0107", Score: 1},
		AwayTeam:        domain.TacticsTeamMeta{ID: "2", Name: "Chelsea", Color: "#034694", Score: 0},
		TeamStats: []domain.RawTeamStat{
			{Key: "possessionPct", Label: "Possession", HomeDisplay: "60%", AwayDisplay: "40%"},
			{Key: "totalShots", Label: "Shots", HomeDisplay: "5", AwayDisplay: "2"},
		},
	}, nil
}

func TestHandleGetMatchTactics(t *testing.T) {
	uc := usecases.NewGetMatchTacticsUseCase(nil, stubHttpTacticsProvider{}, nil, slog.Default())
	srv := NewServer(Config{Version: "test", TacticsUC: uc})

	badReq := httptest.NewRequest(http.MethodGet, "/v1/matches/not-a-number/tactics", nil)
	badRes := httptest.NewRecorder()
	srv.Handler().ServeHTTP(badRes, badReq)
	if badRes.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on invalid ID, got %d", badRes.Code)
	}

	req := httptest.NewRequest(http.MethodGet, "/v1/matches/401879255/tactics?code=PL", nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d body=%s", rec.Code, rec.Body.String())
	}
	if !strings.Contains(rec.Header().Get("Cache-Control"), "max-age=30") {
		t.Fatalf("expected live 30s Cache-Control header, got %q", rec.Header().Get("Cache-Control"))
	}
	var payload domain.MatchTactics
	if err := json.Unmarshal(rec.Body.Bytes(), &payload); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}
	if payload.MatchID != 401879255 || payload.DataTier != domain.Tier2Boxscore {
		t.Fatalf("unexpected tactics payload: %+v", payload)
	}
}
