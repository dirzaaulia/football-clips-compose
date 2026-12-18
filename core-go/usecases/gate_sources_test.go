package usecases

import (
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// The five bad videos of 17 Dec 2026 must be rejected whatever path brought them in.
func TestBadVideosAreRejectedForEverySource(t *testing.T) {
	kick := time.Date(2026, 12, 17, 17, 45, 0, 0, time.UTC)
	pub := kick.Add(4 * time.Hour)
	home, away := 0, 1
	match := domain.Match{
		UTCDate: kick, HomeTeamName: "Ajax Amsterdam", AwayTeamName: "Getafe", HomeScore: &home, AwayScore: &away,
	}
	bad := []domain.VideoCandidate{
		{VideoID: "short", Title: "Un pitido final #AjaxGetafe | #UECL", DurationSeconds: 45, IsShort: true, ChannelHandle: "Getafe C.F."},
		{VideoID: "interview", Title: "Le dichiarazioni | Ajax-Getafe 0-1", DurationSeconds: 236, ChannelHandle: "Getafe C.F."},
		{VideoID: "serbian", Title: "Елшник после Ајакса: Ова победа је за наше навијаче", DurationSeconds: 114},
		{VideoID: "roundup", Title: "Conference League resumen jornada 6", DurationSeconds: 867},
		{VideoID: "score", Title: "Ajax Amsterdam 3-0 Getafe | Resumen", DurationSeconds: 150},
	}
	for _, source := range []string{"API", "RSS", "CATALOG", "AUDIT"} {
		cands := make([]domain.VideoCandidate, len(bad))
		for i, c := range bad {
			c.Source, c.Tier, c.PublishedAt = source, 1, &pub
			cands[i] = c
		}
		if got := EligibleCandidates(match, cands, "PRIMARY"); len(got) != 0 {
			t.Errorf("%s: %d bad videos passed the gate: %v", source, len(got), got[0].VideoID)
		}
	}
}
