package youtube

import (
	"testing"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func TestLocalizedHighlightKeywordAndQueryCleanup(t *testing.T) {
	if got := localizedHighlightKeyword("BL1"); got != "zusammenfassung" {
		t.Errorf("BL1 keyword = %q, want zusammenfassung", got)
	}
	if got := localizedHighlightKeyword("BEL1"); got != "samenvatting" {
		t.Errorf("BEL1 keyword = %q, want samenvatting", got)
	}
	if got := cleanQueryTeamName("FC Cologne"); got != "FC Koln" {
		t.Errorf("cleanQueryTeamName(FC Cologne) = %q, want FC Koln", got)
	}
	if got := cleanQueryTeamName("Waasland-Beveren"); got != "SK Beveren" {
		t.Errorf("cleanQueryTeamName(Waasland-Beveren) = %q, want SK Beveren", got)
	}
}

func TestHasQualityRSSHighlightRejectsGeoBlockedAndNonEmbeddable(t *testing.T) {
	tax := NewTaxonomyRegistry(nil)
	match := domain.Match{HomeTeamName: "FC Cologne", AwayTeamName: "SV Elversberg"}

	geoBlocked := []domain.VideoCandidate{
		{
			VideoID:          "geo1",
			Title:            "FC Köln vs SV Elversberg Highlights",
			DurationSeconds:  200,
			IsEmbeddable:     true,
			BlockedCountries: []string{"DE", "AT", "CH"},
			WatchabilityPct:  98.8,
		},
	}
	if hasQualityRSSHighlight(geoBlocked, match, tax) {
		t.Error("geo-blocked RSS video must NOT short-circuit API fallback")
	}

	nonEmbed := []domain.VideoCandidate{
		{
			VideoID:         "noembed1",
			Title:           "FC Köln vs SV Elversberg Highlights",
			DurationSeconds: 200,
			IsEmbeddable:    false,
			WatchabilityPct: 100.0,
		},
	}
	if hasQualityRSSHighlight(nonEmbed, match, tax) {
		t.Error("non-embeddable RSS video must NOT short-circuit API fallback")
	}

	perfect := []domain.VideoCandidate{
		{
			VideoID:         "perfect1",
			Title:           "FC Köln vs SV Elversberg Zusammenfassung",
			DurationSeconds: 200,
			IsEmbeddable:    true,
			WatchabilityPct: 100.0,
		},
	}
	if !hasQualityRSSHighlight(perfect, match, tax) {
		t.Error("perfect 100% WW embeddable RSS highlight should short-circuit API fallback")
	}
}
