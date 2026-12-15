package postgres

import (
	"reflect"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

func TestBuildPublicMatchesWhere(t *testing.T) {
	yes := true
	from := time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC)
	tests := []struct {
		name      string
		q         ports.CommercialMatchesQuery
		wantWhere string
		wantArgs  []any
	}{
		{name: "no filters", wantWhere: "1=1", wantArgs: []any{}},
		{
			name:      "normalises codes and numbers placeholders in order",
			q:         ports.CommercialMatchesQuery{Competition: " pl ", Status: "finished", DateFrom: &from},
			wantWhere: "1=1 AND competition_id = $1 AND status = $2 AND utc_date >= $3",
			wantArgs:  []any{"PL", "FINISHED", from},
		},
		{
			name:      "team filter reuses one placeholder for both sides",
			q:         ports.CommercialMatchesQuery{Status: "LIVE", TeamID: 42},
			wantWhere: "1=1 AND status = $1 AND (home_team_id = $2 OR away_team_id = $2)",
			wantArgs:  []any{"LIVE", int64(42)},
		},
		{
			name:      "boolean filters add no args",
			q:         ports.CommercialMatchesQuery{HasHighlight: &yes, EmbeddableOnly: true},
			wantWhere: "1=1 AND highlight_video_id IS NOT NULL AND COALESCE((youtube_region_info->>'embeddable')::boolean, false) IS TRUE",
			wantArgs:  []any{},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			where, args := buildPublicMatchesWhere(tt.q)
			if where != tt.wantWhere {
				t.Errorf("where = %q, want %q", where, tt.wantWhere)
			}
			if !reflect.DeepEqual(args, tt.wantArgs) {
				t.Errorf("args = %#v, want %#v", args, tt.wantArgs)
			}
		})
	}
}

func TestFormHistoryGuide(t *testing.T) {
	h := formHistory{}
	// Rows arrive newest-first.
	h.record("Arsenal", "Chelsea", 2, 0)
	h.record("Chelsea", " arsenal ", 1, 1)
	h.record("Arsenal", "Spurs", 0, 3)
	got := h.formGuide()
	want := map[string]string{"arsenal": "L,D,W", "chelsea": "D,L", "spurs": "W"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("formGuide() = %v, want %v", got, want)
	}
}

func TestFormHistoryCapsAtFive(t *testing.T) {
	h := formHistory{}
	for i := 0; i < 7; i++ {
		h.record("A", "B", 1, 0)
	}
	if got := h.formGuide()["a"]; got != "W,W,W,W,W" {
		t.Fatalf("form = %q, want five results", got)
	}
}

func TestAggregateUsage(t *testing.T) {
	day := time.Date(2026, 12, 14, 23, 0, 0, 0, time.UTC)
	events := []domain.APIUsageEvent{
		{KeyID: "k1", StatusCode: 200, CreatedAt: day},
		{KeyID: "k1", StatusCode: 404, CreatedAt: day},
		{KeyID: "k1", StatusCode: 429, CreatedAt: day},
		{KeyID: "k1", StatusCode: 500, CreatedAt: day.Add(2 * time.Hour)},
	}
	aggs := aggregateUsage(events)
	same := aggs[usageAggKey{keyID: "k1", date: "2026-12-14"}]
	next := aggs[usageAggKey{keyID: "k1", date: "2026-12-15"}]
	if same == nil || *same != (usageAggVal{total: 3, err4xx: 1, rl: 1}) {
		t.Fatalf("day 1 agg = %+v", same)
	}
	if next == nil || *next != (usageAggVal{total: 1}) {
		t.Fatalf("day 2 agg = %+v (5xx must not count as 4xx)", next)
	}
}
