package aigw

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestMatchesTeam(t *testing.T) {
	tests := []struct {
		title string
		team  string
		want  bool
	}{
		{"Atalanta 4-4 Inter | Pazzesco 4-4 a Bergamo", "Internazionale", true},
		{"Atalanta 4-4 Inter | Pazzesco 4-4 a Bergamo", "Atalanta", true},
		{"Real Madrid 5-1 PSV | Champions League 26/27 Match Highlights", "PSV Eindhoven", true},
		{"Real Madrid 5-1 PSV | Champions League 26/27 Match Highlights", "Real Madrid", true},
		{"Bodø/Glimt 1-0 LASK | Champions League 26/27 Match Highlights", "Bodo/Glimt", true},
		{"Bodø/Glimt 1-0 LASK | Champions League 26/27 Match Highlights", "LASK Linz", true},
		{"Highlights: Liverpool 4-0 Man Utd", "Manchester United", true},
		{"Highlights: Liverpool 4-0 Man Utd", "Liverpool", true},
		{"Werder Bremen 2-1 Hamburg SV", "Werder Bremen", true},
		{"Werder Bremen 2-1 Hamburg SV", "Hamburger SV", true},
		{"Racing Santander 1-2 Real Sociedad", "Real Sociedad", true},
		{"R. RACING CLUB 3 - 2 REAL SOCIEDAD | RESUMEN LALIGA EA SPORTS", "Racing Santander", true},
		{"Real Racing Club 3-2 Real Sociedad ı HIGHLIGHTS", "Racing Santander", true},
		{"RC STRASBOURG ALSACE - STADE BRESTOIS 29 (0-1) | Week 11", "Strasbourg", true},
		{"RC STRASBOURG ALSACE - STADE BRESTOIS 29 (0-1) | Week 11", "Brest", true},
		{"Strasbourg 0-1 Brest : Le résumé et les buts", "Brest", true},
		{"Nashville SC vs FC Cincinnati | Match Highlights", "FC Cincinnati", true},
		{"Celta Vigo 0-3 Barcelona", "Celta Vigo", true},
		{"Ajax Amsterdam 3-0 ADO Den Haag", "Ajax Amsterdam", true},
		{"Some Random Capsule Video 1-0", "PSV Eindhoven", false},
		{"Arsenal 2-0 Chelsea", "Manchester United", false},
	}

	for _, tc := range tests {
		got := matchesTeam(tc.title, tc.team)
		if got != tc.want {
			t.Errorf("matchesTeam(%q, %q) = %v; want %v", tc.title, tc.team, got, tc.want)
		}
	}
}

func TestRejectPreMatchTraining401882789(t *testing.T) {
	kickoff := time.Date(2026, 11, 28, 20, 0, 0, 0, time.UTC)
	preMatchPub := kickoff.Add(-6 * time.Hour)
	postMatchPub := kickoff.Add(150 * time.Minute)

	match := domain.Match{
		ID:              401882789,
		HomeTeamName:    "Real Madrid",
		AwayTeamName:    "Alavés",
		CompetitionName: "LaLiga",
		UTCDate:         kickoff,
	}

	client := NewClient("", "")
	evalBad := client.evaluateDeterministic(match, []domain.VideoCandidate{
		{
			VideoID:         "HC53xeisJzo",
			Title:           "⏳ FINAL TOUCHES before hosting Alavés! | Real Madrid",
			Source:          "RSS",
			Tier:            1,
			DurationSeconds: 131,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &preMatchPub,
		},
	})
	if evalBad.Verdict != "REJECTED" {
		t.Fatalf("expected REJECTED for pre-match training video, got %+v", evalBad)
	}

	evalGood := client.evaluateDeterministic(match, []domain.VideoCandidate{
		{
			VideoID:         "HC53xeisJzo",
			Title:           "⏳ FINAL TOUCHES before hosting Alavés! | Real Madrid",
			Source:          "RSS",
			Tier:            1,
			DurationSeconds: 131,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &postMatchPub,
		},
		{
			VideoID:         "REAL_HL_123",
			Title:           "Real Madrid 1-2 Alavés | RESUMEN | LaLiga",
			Source:          "RSS",
			Tier:            1,
			DurationSeconds: 185,
			WatchabilityPct: 100.0,
			IsEmbeddable:    true,
			PublishedAt:     &postMatchPub,
		},
	})
	if evalGood.Verdict != "ACCEPTED" || evalGood.VideoID != "REAL_HL_123" {
		t.Fatalf("expected ACCEPTED REAL_HL_123, got %+v", evalGood)
	}
}

func TestIsValidHighlightCandidateMelhoresMomentosAndManUtd(t *testing.T) {
	kickoff := time.Date(2026, 12, 2, 20, 15, 0, 0, time.UTC)
	pub := kickoff.Add(3 * time.Hour)
	braMatch := domain.Match{HomeTeamName: "Flamengo", AwayTeamName: "Chapecoense", UTCDate: kickoff}
	if !IsValidHighlightCandidate(braMatch, domain.VideoCandidate{
		VideoID: "AdiwnbrH1lI", Title: "FLAMENGO 0 X 0 CHAPECOENSE | MELHORES MOMENTOS | BRASILEIRÃO (02/12/26)",
		DurationSeconds: 161, PublishedAt: &pub,
	}) {
		t.Fatal("expected MELHORES MOMENTOS Brazilian highlight to be valid")
	}
	plMatch := domain.Match{HomeTeamName: "Newcastle United", AwayTeamName: "Manchester United", UTCDate: kickoff}
	if !IsValidHighlightCandidate(plMatch, domain.VideoCandidate{
		VideoID: "1h0SAeSTQoI", Title: "Newcastle 2-1 Man Utd | Highlights",
		DurationSeconds: 130, PublishedAt: &pub,
	}) {
		t.Fatal("expected Man Utd alias highlight to be valid")
	}

	fl1Match := domain.Match{HomeTeamName: "Brest", AwayTeamName: "Paris FC", UTCDate: kickoff}
	if !IsValidHighlightCandidate(fl1Match, domain.VideoCandidate{
		VideoID: "HKTGZkYpux8", Title: "STADE BRESTOIS 29 - PARIS FC (1-0) | Week 12 - Ligue 1 McDonald's 26/27",
		Tier: 1, DurationSeconds: 320, PublishedAt: &pub,
	}) {
		t.Fatal("expected Ligue 1 official Tier 1 highlight without 'Highlights' word to be valid")
	}

	eng2Match := domain.Match{HomeTeamName: "Queens Park Rangers", AwayTeamName: "Wolverhampton Wanderers", UTCDate: kickoff}
	if !IsValidHighlightCandidate(eng2Match, domain.VideoCandidate{
		VideoID: "Gx_i6jIu240", Title: "QPR 0-1 Wolverhampton Wanderers | Match Highlights | Sky Bet Championship",
		Tier: 1, DurationSeconds: 146, PublishedAt: &pub,
	}) {
		t.Fatal("expected QPR alias highlight to be valid")
	}

	splMatch := domain.Match{HomeTeamName: "Al Riyadh", AwayTeamName: "Al Hazem", UTCDate: kickoff}
	if !IsValidHighlightCandidate(splMatch, domain.VideoCandidate{
		VideoID: "SPL_AR_1", Title: "ملخص مباراة الرياض والحزم | دوري روشن السعودي",
		Tier: 1, DurationSeconds: 210, PublishedAt: &pub,
	}) {
		t.Fatal("expected Arabic SPL highlight to be valid")
	}

	bl1Match := domain.Match{HomeTeamName: "1. FC Union Berlin", AwayTeamName: "Hamburg SV", UTCDate: kickoff}
	if !IsValidHighlightCandidate(bl1Match, domain.VideoCandidate{
		VideoID: "qRWJQoqD1Kc", Title: "Capaldo Hits LAST-MINUTE Winner! | UNION BERLIN - HAMBURGER SV | Highlights | MD 12 – Bundesliga",
		Tier: 1, DurationSeconds: 188, PublishedAt: &pub,
	}) {
		t.Fatal("expected Hamburger SV highlight to match Hamburg SV")
	}

	olMatch := domain.Match{HomeTeamName: "Lyon", AwayTeamName: "AS Monaco", UTCDate: kickoff}
	if !IsValidHighlightCandidate(olMatch, domain.VideoCandidate{
		VideoID: "XsY0TeOvR-w", Title: "HIGHLIGHTS, OL 1-3 AS Monaco (Abline, Vanderson, Balogun) | Ligue 1, J12",
		Tier: 1, DurationSeconds: 681, PublishedAt: &pub,
	}) {
		t.Fatal("expected OL highlight to match Lyon")
	}
}
