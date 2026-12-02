package aigw

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestMatchBL1CologneElversberg401884721(t *testing.T) {
	kickoff := time.Date(2026, 11, 28, 14, 30, 0, 0, time.UTC)
	postMatch := kickoff.Add(2 * time.Hour)
	match := domain.Match{
		ID:              401884721,
		CompetitionID:   "BL1",
		CompetitionName: "Bundesliga",
		HomeTeamName:    "FC Cologne",
		AwayTeamName:    "SV Elversberg",
		UTCDate:         kickoff,
	}

	candidates := []domain.VideoCandidate{
		{
			VideoID:         "D7pbtP74xGw",
			Title:           "1. FC Köln vs. SV Elversberg | Matchday 11 - Bundesliga 2026/27",
			DurationSeconds: 8695,
			WatchabilityPct: 0.8,
			IsEmbeddable:    false,
			PublishedAt:     &postMatch,
			Source:          "RSS",
		},
		{
			VideoID:         "quzkB92XPEY",
			Title:           "🔴 Köln gegen Elversberg 5 - 0 | HIGHLIGHTS & GOALS | Bundesliga 2026 – eFootball Simulation",
			DurationSeconds: 4994,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &postMatch,
			Source:          "API",
		},
		{
			VideoID:         "prgagqZUFuc",
			Title:           "Köln vs. SV Elversberg 5-0 | Bundesliga | Match Full-time highlights",
			DurationSeconds: 16,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &postMatch,
			Source:          "API",
		},
		{
			VideoID:         "LhE4w4BhEWg",
			Title:           "FC Köln - Elversberg | 5-0 | Highlights | Bundesliga 2026-27 | köln elversberg",
			DurationSeconds: 177,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &postMatch,
			Source:          "API",
		},
		{
			VideoID:         "_bTCoH_CQ94",
			Title:           "FC Köln - SV Elversberg | 5:0 | Zusammenfassung | 2. Bundesliga 2026/27",
			DurationSeconds: 177,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &postMatch,
			Source:          "API",
		},
	}

	client := NewClient("", "")
	eval := client.evaluateDeterministic(match, candidates)
	if eval.Verdict != "ACCEPTED" {
		t.Fatalf("expected ACCEPTED for FC Cologne vs SV Elversberg, got %s (%s)", eval.Verdict, eval.Reason)
	}
	if eval.VideoID != "LhE4w4BhEWg" && eval.VideoID != "_bTCoH_CQ94" {
		t.Fatalf("expected valid highlight LhE4w4BhEWg or _bTCoH_CQ94, got %s", eval.VideoID)
	}
}

func TestMatchBEL1HyphenAliasesAndBruggeCollision(t *testing.T) {
	if !matchesTeam("Lommel SK - Zulte Waregem | Samenvatting | JPL", "zulte-waregem") {
		t.Error("expected zulte-waregem to match space-separated 'Zulte Waregem'")
	}
	if !matchesTeam("Charleroi - SK Beveren | Samenvatting", "waasland-beveren") {
		t.Error("expected waasland-beveren to match 'SK Beveren'")
	}
	if !matchesTeam("Charleroi - SK Beveren | Samenvatting", "royal charleroi sc") {
		t.Error("expected royal charleroi sc to match 'Charleroi'")
	}
	if matchesTeam("KV Mechelen vs. Club Brugge - Game Highlights", "cercle brugge ksv") {
		t.Error("city-collision bug: 'cercle brugge ksv' must NOT match 'Club Brugge'")
	}
}

func TestScoringHierarchySoftEmbeddableVsGeoBlocked(t *testing.T) {
	kickoff := time.Date(2026, 11, 28, 14, 0, 0, 0, time.UTC)
	post := kickoff.Add(2 * time.Hour)
	match := domain.Match{
		HomeTeamName: "Atalanta",
		AwayTeamName: "AS Roma",
		UTCDate:      kickoff,
	}

	client := NewClient("", "")

	// Case 1: 100% WW non-embeddable Tier 1 must beat 2.4% WW embeddable Tier 2 broadcaster
	eval1 := client.evaluateDeterministic(match, []domain.VideoCandidate{
		{VideoID: "non_embed_ww", Title: "Atalanta vs AS Roma Highlights", DurationSeconds: 200, WatchabilityPct: 100.0, IsEmbeddable: false, Tier: 1, PublishedAt: &post},
		{VideoID: "embed_geoblocked", Title: "Atalanta vs AS Roma Highlights", DurationSeconds: 200, WatchabilityPct: 2.4, AllowedCountries: []string{"GB"}, IsEmbeddable: true, Tier: 2, PublishedAt: &post},
	})
	if eval1.VideoID != "non_embed_ww" {
		t.Errorf("expected 100%% WW non-embeddable to beat 2.4%% geo-blocked broadcaster, got %s", eval1.VideoID)
	}

	// Case 2: 100% WW embeddable must beat 100% WW non-embeddable
	eval2 := client.evaluateDeterministic(match, []domain.VideoCandidate{
		{VideoID: "non_embed_ww", Title: "Atalanta vs AS Roma Highlights", DurationSeconds: 200, WatchabilityPct: 100.0, IsEmbeddable: false, Tier: 1, PublishedAt: &post},
		{VideoID: "embed_ww", Title: "Atalanta vs AS Roma Highlights", DurationSeconds: 200, WatchabilityPct: 100.0, IsEmbeddable: true, Tier: 1, PublishedAt: &post},
	})
	if eval2.VideoID != "embed_ww" {
		t.Errorf("expected 100%% WW embeddable to beat 100%% WW non-embeddable, got %s", eval2.VideoID)
	}
}

func TestNormalizePortugueseTurkishSlavicDiacritics(t *testing.T) {
	if !matchesTeam("Highlights | SL Benfica 4-0 FC Famalicão| Liga Portugal Betclic", "famalicao") {
		t.Error("expected Portuguese 'Famalicão' (ã) to match ASCII 'famalicao'")
	}
	if !matchesTeam("Beşiktaş 2-1 Fenerbahçe | Maç Özeti", "besiktas") {
		t.Error("expected Turkish 'Beşiktaş' (ş) to match 'besiktas'")
	}
	if !matchesTeam("Lech Poznań 3-0 Legia | Highlights", "lech poznan") {
		t.Error("expected Polish 'Poznań' (ń) to match 'lech poznan'")
	}
}

func TestMatchSTVVAbbreviation401878926(t *testing.T) {
	if !matchesTeam("Samenvatting | STVV - KRC Genk - 2026-2027", "sint-truidense") {
		t.Error("expected 'sint-truidense' to match official Belgian abbreviation 'STVV'")
	}
	if !matchesTeam("Samenvatting | STVV - KRC Genk - 2026-2027", "racing genk") {
		t.Error("expected 'racing genk' to match 'KRC Genk'")
	}
}
