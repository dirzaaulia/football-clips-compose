package usecases

import (
	"context"
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type stubReportProbe struct {
	title    string
	author   string
	oembedOK bool
	playable bool
}

func (s stubReportProbe) FetchOEmbedTitleAndAuthor(context.Context, string) (string, string, bool) {
	return s.title, s.author, s.oembedOK
}

func (s stubReportProbe) IsEmbedPagePlayable(context.Context, string) bool {
	return s.playable
}

func TestVerifyHighlightReport_AutoClosesSingleFalseWrongMatchReport(t *testing.T) {
	rep := domain.HighlightReport{
		ID:              101,
		MatchID:         401915001,
		HomeTeamName:    "Manchester United",
		AwayTeamName:    "Tottenham Hotspur",
		ReportedVideoID: "vid123",
		PrimaryVideoID:  "vid123",
		Reason:          "wrong_match",
	}
	probe := stubReportProbe{
		title:    "Man Utd 2-1 Spurs | Premier League Highlights",
		author:   "Manchester United",
		oembedOK: true,
		playable: true,
	}
	v := VerifyHighlightReport(context.Background(), probe, rep, 1)
	if !v.AutoClose || v.Status != "verified_ok" || !v.TitleMatched || !v.Playable {
		t.Fatalf("expected verified_ok auto-close, got %+v", v)
	}
}

func TestVerifyHighlightReport_EscalatesOnQuorumEvenWhenVerified(t *testing.T) {
	rep := domain.HighlightReport{
		ID:              102,
		MatchID:         401915001,
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Chelsea",
		ReportedVideoID: "vid123",
		PrimaryVideoID:  "vid123",
		Reason:          "wrong_match",
	}
	probe := stubReportProbe{
		title:    "Arsenal 3-1 Chelsea | Official Highlights",
		author:   "Arsenal",
		oembedOK: true,
		playable: true,
	}
	v := VerifyHighlightReport(context.Background(), probe, rep, 2)
	if v.AutoClose || v.Status != "quorum_escalation" || v.ReporterCount != 2 {
		t.Fatalf("expected quorum_escalation, got %+v", v)
	}
}

func TestVerifyHighlightReport_EscalatesBrokenVideo(t *testing.T) {
	rep := domain.HighlightReport{
		ID:              103,
		MatchID:         401915002,
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Chelsea",
		ReportedVideoID: "bad999",
		Reason:          "unavailable_geoblocked",
	}
	probe := stubReportProbe{
		title:    "Arsenal 3-1 Chelsea",
		author:   "Arsenal",
		oembedOK: true,
		playable: false,
	}
	v := VerifyHighlightReport(context.Background(), probe, rep, 1)
	if v.AutoClose || v.Status != "broken" || v.Playable {
		t.Fatalf("expected broken escalation, got %+v", v)
	}
}

func TestVerifyHighlightReport_EscalatesPossibleMismatch(t *testing.T) {
	rep := domain.HighlightReport{
		ID:              104,
		MatchID:         401915003,
		HomeTeamName:    "Arsenal",
		AwayTeamName:    "Chelsea",
		ReportedVideoID: "other777",
		Reason:          "wrong_match",
	}
	probe := stubReportProbe{
		title:    "Liverpool 2-0 Everton | Merseyside Derby Highlights",
		author:   "Liverpool FC",
		oembedOK: true,
		playable: true,
	}
	v := VerifyHighlightReport(context.Background(), probe, rep, 1)
	if v.AutoClose || v.Status != "possible_mismatch" || v.TitleMatched {
		t.Fatalf("expected possible_mismatch escalation, got %+v", v)
	}
}
