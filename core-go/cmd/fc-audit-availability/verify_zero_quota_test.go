package main

import (
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func intPtr(v int) *int { return &v }

func TestTitleScoreMatchesMatch(t *testing.T) {
	m := domain.Match{HomeScore: intPtr(3), AwayScore: intPtr(1)}
	if !titleScoreMatchesMatch("Arsenal 3-1 Chelsea | Highlights", m) {
		t.Fatal("expected 3-1 to match HomeScore=3, AwayScore=1")
	}
	if !titleScoreMatchesMatch("Arsenal vs Chelsea | Official Highlights", m) {
		t.Fatal("expected title without scoreline to pass")
	}
	if titleScoreMatchesMatch("Arsenal 0-2 Chelsea | U21 Highlights", m) {
		t.Fatal("expected 0-2 scoreline mismatch to fail")
	}
}
