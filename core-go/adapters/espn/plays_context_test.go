package espn

import (
	"strings"
	"testing"
)

func TestExtractNotableCommentaryStructuredAndTeamTagged(t *testing.T) {
	items := []rawSummaryCommentary{
		{
			Text: "Attempt saved. Johan Manzambi (Aston Villa) right footed shot from the centre of the box is saved in the bottom left corner by James Trafford (Leeds United).",
			Time: struct {
				DisplayValue string `json:"displayValue"`
			}{DisplayValue: "44'"},
		},
		{
			Text: "Own Goal by Ilia Gruev, Leeds United. Aston Villa 2, Leeds United 0.",
			Time: struct {
				DisplayValue string `json:"displayValue"`
			}{DisplayValue: "28'"},
		},
		{
			Text: "Goal! Genoa 0, Udinese 1. Oier Zarraga (Udinese) right footed shot from the right side of the box to the top right corner. Assisted by Jurgen Ekkelenkamp.",
			Time: struct {
				DisplayValue string `json:"displayValue"`
			}{DisplayValue: "68'"},
		},
	}
	got := extractNotableCommentary(items)
	if len(got) != 3 {
		t.Fatalf("expected 3 structured moments, got %#v", got)
	}
	if !strings.Contains(got[0], "Save (Leeds United GK James Trafford) denied Johan Manzambi (Aston Villa)") {
		t.Fatalf("unexpected save line: %q", got[0])
	}
	if strings.Contains(strings.ToLower(strings.Join(got, " ")), "from the centre of the box") {
		t.Fatalf("raw ESPN play-by-play prose leaked into structured moments: %#v", got)
	}
	if !strings.Contains(got[1], "Own goal by Ilia Gruev (Leeds United)") {
		t.Fatalf("unexpected own goal line: %q", got[1])
	}
	if !strings.Contains(got[2], "Goal (Udinese): Oier Zarraga scored") {
		t.Fatalf("unexpected goal line: %q", got[2])
	}
}
