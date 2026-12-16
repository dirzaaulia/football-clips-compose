package main

import (
	"strings"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestRenderReportPassAndFail(t *testing.T) {
	at := time.Date(2026, 12, 16, 3, 0, 0, 0, time.UTC)
	pass := renderReport(domain.HighlightAudit{ByComp: map[string]*domain.CompAudit{"PL": {Finished: 2, Linked: 2, Reach99: 2}}}, 10, 3, at)
	if !strings.Contains(pass, "**PASS**") || !strings.Contains(pass, "2026-12-16 03:00") {
		t.Fatalf("pass report malformed:\n%s", pass)
	}
	fail := renderReport(domain.HighlightAudit{
		ByComp:     map[string]*domain.CompAudit{},
		Violations: []domain.AuditViolation{{MatchID: 1, CompetitionID: "PL", Violation: domain.Violation{Rule: "NOT_OFFICIAL_CHANNEL"}}},
	}, 10, 3, at)
	if !strings.Contains(fail, "**FAIL**") || !strings.Contains(fail, "NOT_OFFICIAL_CHANNEL") {
		t.Fatalf("fail report malformed:\n%s", fail)
	}
}
