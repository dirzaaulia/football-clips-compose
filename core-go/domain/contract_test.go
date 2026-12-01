package domain

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

type gatewayFixtureEnvelope struct {
	AnalyticsEvent  AnalyticsEventInput  `json:"analytics_event"`
	AppCrash        AppCrashInput        `json:"app_crash"`
	ClubFollow      ClubFollowInput      `json:"club_follow"`
	HighlightReport HighlightReportInput `json:"highlight_report"`
	Entitlement     EntitlementStatus    `json:"entitlement_status"`
}

func loadContractFixture(t *testing.T, name string) []byte {
	t.Helper()
	path := filepath.Join("..", "..", "openspec", "specs", "contracts", "fixtures", name)
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read contract fixture %s: %v", path, err)
	}
	return raw
}

func TestOpenSpecContractFixturesDeserializeIntoDomainTypes(t *testing.T) {
	var match Match
	if err := json.Unmarshal(loadContractFixture(t, "match.json"), &match); err != nil {
		t.Fatalf("unmarshal match.json: %v", err)
	}
	if match.ID != 401841330 || match.CompetitionID != "PL" || !match.IsFinished() {
		t.Fatalf("unexpected match contract values: %+v", match)
	}

	var standing StandingEntry
	if err := json.Unmarshal(loadContractFixture(t, "standing.json"), &standing); err != nil {
		t.Fatalf("unmarshal standing.json: %v", err)
	}
	if standing.CompetitionCode != "PL" || standing.Position != 1 || standing.Points != 32 {
		t.Fatalf("unexpected standing contract values: %+v", standing)
	}

	var short FootballShort
	if err := json.Unmarshal(loadContractFixture(t, "short.json"), &short); err != nil {
		t.Fatalf("unmarshal short.json: %v", err)
	}
	if short.YouTubeVideoID != "abc123XYZ89" || short.HypeScore < 60 {
		t.Fatalf("unexpected short contract values: %+v", short)
	}

	var trace MatchWaterfallTrace
	if err := json.Unmarshal(loadContractFixture(t, "telemetry-waterfall.json"), &trace); err != nil {
		t.Fatalf("unmarshal telemetry-waterfall.json: %v", err)
	}
	if trace.MatchID != 401841330 || trace.Outcome != "LINKED" || len(trace.Candidates) != 1 {
		t.Fatalf("unexpected waterfall trace values: %+v", trace)
	}

	var gateway gatewayFixtureEnvelope
	if err := json.Unmarshal(loadContractFixture(t, "gateway-api.json"), &gateway); err != nil {
		t.Fatalf("unmarshal gateway-api.json: %v", err)
	}
	if gateway.AnalyticsEvent.Platform == "" || gateway.AppCrash.VersionCode <= 0 || !gateway.Entitlement.IsPremium {
		t.Fatalf("unexpected gateway-api contract values: %+v", gateway)
	}
}
