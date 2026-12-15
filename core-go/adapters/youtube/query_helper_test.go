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
	if got := localizedHighlightKeyword("SPL"); got != "ملخص" {
		t.Errorf("SPL keyword = %q, want ملخص", got)
	}
	if !teamMatchesTitle(normalizeText("ملخص مباراة الرياض والحزم | دوري روشن"), normalizeText("Al Riyadh")) {
		t.Error("expected Arabic Al Riyadh title to match")
	}
	if !teamMatchesTitle(normalizeText("ملخص مباراة الرياض والحزم | دوري روشن"), normalizeText("Al Hazem")) {
		t.Error("expected Arabic Al Hazem title to match")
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

func TestOfficialChannelWhitelistRejectsPirateChannels(t *testing.T) {
	client := NewClient("", nil)
	client.SetOfficialChannels(map[string]int{
		"UC_OFFICIAL_CLUB":  1,
		"UC_OFFICIAL_BCAST": 2,
	})

	pirateID := "UC_SPONITOR_PIRATE"
	officialID := "UC_OFFICIAL_CLUB"
	bcastID := "UC_OFFICIAL_BCAST"

	match := domain.Match{HomeTeamName: "Bayern Munich", AwayTeamName: "FC Cologne"}
	filtered := client.filterCandidates([]domain.VideoCandidate{
		{VideoID: "pirate1", Title: "Bayern Munich vs FC Koln Highlights", ChannelID: &pirateID},
		{VideoID: "club1", Title: "Bayern Munich vs FC Koln Highlights", ChannelID: &officialID},
		{VideoID: "bcast1", Title: "Bayern Munich vs FC Koln Highlights", ChannelID: &bcastID},
	}, match)

	if len(filtered) != 2 {
		t.Fatalf("expected 2 official candidates after pirate rejection, got %d", len(filtered))
	}
	for _, c := range filtered {
		if c.VideoID == "pirate1" {
			t.Fatal("pirate channel must be hard-rejected by official whitelist")
		}
		if c.VideoID == "club1" && c.Tier != 1 {
			t.Errorf("expected club1 Tier=1, got %d", c.Tier)
		}
		if c.VideoID == "bcast1" && c.Tier != 2 {
			t.Errorf("expected bcast1 Tier=2, got %d", c.Tier)
		}
	}
}

func TestTeamMatchesTitleAliases(t *testing.T) {
	tNorm := normalizeText("Newcastle 2-1 Man Utd | Highlights")
	if !teamMatchesTitle(tNorm, normalizeText("Newcastle United")) || !teamMatchesTitle(tNorm, normalizeText("Manchester United")) {
		t.Fatal("expected Newcastle United and Manchester United (Man Utd) to match")
	}
}

func TestUnofficialChannelRejectedEvenWithDeficitMissingOrCup(t *testing.T) {
	client := NewClient("", nil)
	client.SetOfficialChannels(map[string]int{"UC_OFFICIAL_CLUB": 1})
	otherID := "UC_OTHER_CHANNEL"
	vid := "prim1"
	cand := []domain.VideoCandidate{
		{VideoID: "apiBackup1", Title: "Bayern Munich vs FC Koln Highlights", ChannelID: &otherID, Source: "API"},
	}
	matches := map[string]domain.Match{
		"geo deficit": {
			CompetitionID: "BL1", HomeTeamName: "Bayern Munich", AwayTeamName: "FC Cologne",
			HighlightVideoID: &vid,
			RegionInfo:       &domain.RegionInfo{Allowed: []string{"DE"}, WatchabilityPct: 0.4},
		},
		"primary missing": {CompetitionID: "BL1", HomeTeamName: "Bayern Munich", AwayTeamName: "FC Cologne"},
		"cup competition": {CompetitionID: "DFB", HomeTeamName: "Bayern Munich", AwayTeamName: "FC Cologne"},
	}
	for name, match := range matches {
		if got := client.filterCandidates(cand, match); len(got) != 0 {
			t.Errorf("%s: unofficial channel must be rejected, got %+v", name, got)
		}
	}
}

func TestEmptyWhitelistFailsClosedWhenRequired(t *testing.T) {
	client := NewClient("", nil).RequireOfficialWhitelist(true)
	otherID := "UC_OTHER_CHANNEL"
	match := domain.Match{HomeTeamName: "Bayern Munich", AwayTeamName: "FC Cologne"}
	got := client.filterCandidates([]domain.VideoCandidate{
		{VideoID: "x", Title: "Bayern Munich vs FC Koln Highlights", ChannelID: &otherID},
	}, match)
	if len(got) != 0 {
		t.Fatalf("empty whitelist must fail closed, got %+v", got)
	}
}
