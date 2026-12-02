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

func TestOpenSpecAllTenContractFixturesDeserializeIntoDomainTypes(t *testing.T) {
	var match Match
	if err := json.Unmarshal(loadContractFixture(t, "match.json"), &match); err != nil || !match.IsFinished() {
		t.Fatalf("unmarshal match.json: %v %+v", err, match)
	}
	var standing StandingEntry
	if err := json.Unmarshal(loadContractFixture(t, "standing.json"), &standing); err != nil || standing.Points != 32 {
		t.Fatalf("unmarshal standing.json: %v %+v", err, standing)
	}
	var short FootballShort
	if err := json.Unmarshal(loadContractFixture(t, "short.json"), &short); err != nil || short.HypeScore < 60 {
		t.Fatalf("unmarshal short.json: %v %+v", err, short)
	}
	var trace MatchWaterfallTrace
	if err := json.Unmarshal(loadContractFixture(t, "telemetry-waterfall.json"), &trace); err != nil || trace.Outcome != "LINKED" {
		t.Fatalf("unmarshal telemetry-waterfall.json: %v %+v", err, trace)
	}
	var gateway gatewayFixtureEnvelope
	if err := json.Unmarshal(loadContractFixture(t, "gateway-api.json"), &gateway); err != nil || !gateway.Entitlement.IsPremium {
		t.Fatalf("unmarshal gateway-api.json: %v %+v", err, gateway)
	}
	var club SupportedClub
	if err := json.Unmarshal(loadContractFixture(t, "club.json"), &club); err != nil || club.TeamID != 359 {
		t.Fatalf("unmarshal club.json: %v %+v", err, club)
	}
	var comp Competition
	if err := json.Unmarshal(loadContractFixture(t, "competition.json"), &comp); err != nil || comp.ID != "PL" {
		t.Fatalf("unmarshal competition.json: %v %+v", err, comp)
	}
	var tactics MatchTactics
	if err := json.Unmarshal(loadContractFixture(t, "match-tactics.json"), &tactics); err != nil || tactics.MatchID != 401879255 {
		t.Fatalf("unmarshal match-tactics.json: %v %+v", err, tactics)
	}
	var poll MatchPollSummary
	if err := json.Unmarshal(loadContractFixture(t, "match-poll.json"), &poll); err != nil || poll.TotalVotes != 1000 {
		t.Fatalf("unmarshal match-poll.json: %v %+v", err, poll)
	}
	var offer AffiliateOffer
	if err := json.Unmarshal(loadContractFixture(t, "affiliate-offer.json"), &offer); err != nil || offer.Network != "amazon" {
		t.Fatalf("unmarshal affiliate-offer.json: %v %+v", err, offer)
	}
}
