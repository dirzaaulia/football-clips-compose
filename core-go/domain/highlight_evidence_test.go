package domain

import "testing"

func intPtr(v int) *int { return &v }

func TestEvidenceViolations(t *testing.T) {
	match := func(home, away string, hs, as int) Match {
		return Match{HomeTeamName: home, AwayTeamName: away, HomeScore: intPtr(hs), AwayScore: intPtr(as)}
	}
	cases := []struct {
		name    string
		m       Match
		v       LinkedVideo
		wantRul string
	}{
		{"vertical short", match("Ajax Amsterdam", "Getafe", 0, 1),
			LinkedVideo{Title: "Un pitido final #AjaxGetafe | #UECL", DurationSeconds: 45, IsShort: true, ChannelHandle: "Getafe C.F."}, RuleShortForm},
		{"italian interview", match("Atalanta", "Mjallby", 4, 0),
			LinkedVideo{Title: "Le dichiarazioni di Ederson | Atalanta-Mjallby 4-0 | UECL", DurationSeconds: 236, ChannelHandle: "Atalanta Bergamasca Calcio"}, RuleNoEvidence},
		{"serbian interview", match("Red Star Belgrade", "Trabzonspor", 2, 1),
			LinkedVideo{Title: "Елшник после Трабзонспора: Ова победа је за наше навијаче", DurationSeconds: 114}, RuleNoEvidence},
		{"round summary", match("AS Monaco", "Lincoln Red Imps", 6, 0),
			LinkedVideo{Title: "Conference League 2026 resumen jornada 6", DurationSeconds: 867}, RuleRoundup},
		{"score mismatch", match("Granada", "Athletic Club", 0, 6),
			LinkedVideo{Title: "Robert Navarro | Granada CF 0-5 Athletic Club | Copa", DurationSeconds: 104, ChannelHandle: "Athletic Club"}, RuleScoreMismatch},
		{"too short without verdict", match("Cadiz", "Sporting", 2, 4),
			LinkedVideo{Title: "Resumen Cadiz Sporting", DurationSeconds: 60}, RuleNeedsVerdict},
		{"verdict single clip", match("Cadiz", "Sporting", 2, 4),
			LinkedVideo{Title: "Resumen Cadiz Sporting", DurationSeconds: 100, Verdict: "single_clip"}, RuleVerdict},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if !hasRule(evidenceViolations(c.m, c.v), c.wantRul) {
				t.Fatalf("expected %s, got %v", c.wantRul, evidenceViolations(c.m, c.v))
			}
		})
	}
}

func TestEvidenceAcceptsRealHighlights(t *testing.T) {
	m := Match{HomeTeamName: "Paris Saint-Germain", AwayTeamName: "Estac Troyes", HomeScore: intPtr(1), AwayScore: intPtr(0)}
	ok := []LinkedVideo{
		{Title: "PARIS SAINT-GERMAIN - ESTAC TROYES (1-0) | Week 10 - Ligue 1", DurationSeconds: 200, ChannelHandle: "Ligue 1"},
		{Title: "Resumen PSG Troyes | Highlights", DurationSeconds: 150, ChannelHandle: "Paris Saint-Germain"},
		{Title: "Elshnik reacts", DurationSeconds: 150, Verdict: VerdictFullHighlight},
	}
	for _, v := range ok {
		if got := evidenceViolations(m, v); len(got) != 0 {
			t.Fatalf("%q rejected: %v", v.Title, got)
		}
	}
}

func TestRoundupNeedsNoTeamAndNoScoreline(t *testing.T) {
	m := Match{HomeTeamName: "Omonia Nicosia", AwayTeamName: "NEC Nijmegen"}
	if isRoundup(m, "Highlights | N.E.C. vs OMONOIA 3-1 (UEL League Phase 2026-27, MD4)") {
		t.Fatal("a titled scoreline is one match, not a round recap")
	}
	if isRoundup(m, "A successful European night! HIGHLIGHTS UEL MD3: Union - Hapoel Beer-Sheva") {
		t.Fatal("a versus title is one match")
	}
	if !isRoundup(m, "EVERY Champions League Goal From Matchday 6 | Highlights") {
		t.Fatal("a round recap without teams must be rejected")
	}
}

func TestDatesInTitlesAreNotScorelines(t *testing.T) {
	for _, title := range []string{"Aarhus GF - FC Twente (10-12-2026) | Highlights", "Freiburg - Twente (2026-11-26) Highlights"} {
		if _, _, ok := titleScore(title); ok {
			t.Errorf("%q read a date as a scoreline", title)
		}
		if TitleScoreConflicts(title, intPtr(1), intPtr(0)) {
			t.Errorf("%q conflicts with the result because of its date", title)
		}
	}
	if a, b, ok := titleScore("Barcelona 2-1 Man City (10-12-2026)"); !ok || a != 2 || b != 1 {
		t.Errorf("real scoreline lost next to a date: %d-%d %v", a, b, ok)
	}
}

func TestClubNumbersAreNotScorelines(t *testing.T) {
	title := "Mainz dreht wilde Partie! | 1. FSV Mainz 05 - 1. FC Union Berlin | Highlights"
	if _, _, ok := titleScore(title); ok {
		t.Errorf("%q read club numbers as a scoreline", title)
	}
	if TitleScoreConflicts(title, intPtr(2), intPtr(1)) {
		t.Errorf("%q conflicts with the result", title)
	}
}

func TestLeagueVersusUploadCountsAsHighlight(t *testing.T) {
	m := Match{HomeTeamName: "Nicaragua", AwayTeamName: "Montserrat"}
	v := LinkedVideo{Title: "Nicaragua vs Montserrat | 26/27 Concacaf Nations League Play-In", DurationSeconds: 300, ChannelHandle: "Concacaf"}
	if !hasEvidence(m, v) {
		t.Error("league upload naming both teams should count")
	}
	v.DurationSeconds = 6000
	if hasEvidence(m, v) {
		t.Error("a 100 minute upload is a replay, not a highlight")
	}
	v.DurationSeconds, v.Title = 300, "York City v Carlisle | Key Moments"
	if !HasHighlightKeyword(v.Title) {
		t.Error("key moments is the FA highlight label")
	}
}

func TestInterviewWithScorelineIsNotHighlightEvidence(t *testing.T) {
	m := Match{HomeTeamName: "Crystal Palace", AwayTeamName: "Arsenal", HomeScore: intPtr(1), AwayScore: intPtr(1)}
	interview := LinkedVideo{
		VideoID: "76FuXPudE4Q", DurationSeconds: 134, ChannelHandle: "Sky Sports Premier League",
		Title: "David Raya shares his frustrations after Arsenal's 1-1 draw at Crystal Palace",
	}
	if hasEvidence(m, interview) {
		t.Fatalf("interview title must not pass hasEvidence without a verdict")
	}
	if !hasRule(evidenceViolations(m, interview), RuleNoEvidence) {
		t.Fatalf("expected RuleNoEvidence for unverified interview, got %v", evidenceViolations(m, interview))
	}
	highlight := LinkedVideo{
		VideoID: "r7eOMURNVi4", DurationSeconds: 186, ChannelHandle: "Sky Sports Premier League",
		Title: "Disasi header cancels out Havertz goal | Crystal Palace 1-1 Arsenal | Premier League Highlights",
	}
	if !hasEvidence(m, highlight) {
		t.Fatalf("explicit highlight title must pass hasEvidence")
	}
	cleanScoreTitle := LinkedVideo{
		VideoID: "clean1", DurationSeconds: 180, ChannelHandle: "Premier League",
		Title: "Crystal Palace 1-1 Arsenal | Premier League",
	}
	if !hasEvidence(m, cleanScoreTitle) {
		t.Fatalf("clean scoreline title without interview phrasing must still pass hasEvidence")
	}
}
