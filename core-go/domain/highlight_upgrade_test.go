package domain

import "testing"

func TestIsBetterHighlightEmbeddableUpgrade(t *testing.T) {
	nonEmb := false
	emb := true
	existingID := "old_non_embed"

	cases := []struct {
		name       string
		currEmb    *bool
		currWW     float64
		candEmb    bool
		candWW     float64
		wantBetter bool
	}{
		{
			name:       "upgrades_non_embeddable_to_embeddable_same_ww",
			currEmb:    &nonEmb,
			currWW:     100.0,
			candEmb:    true,
			candWW:     98.0,
			wantBetter: true,
		},
		{
			name:       "rejects_embeddable_when_ww_drops_sharply",
			currEmb:    &nonEmb,
			currWW:     100.0,
			candEmb:    true,
			candWW:     20.0,
			wantBetter: false,
		},
		{
			name:       "keeps_current_when_already_embeddable",
			currEmb:    &emb,
			currWW:     100.0,
			candEmb:    true,
			candWW:     100.0,
			wantBetter: false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			curr := Match{
				HighlightVideoID: &existingID,
				RegionInfo: &RegionInfo{
					WatchabilityPct: tc.currWW,
					Tier:            1,
					DurationSeconds: 200,
					Embeddable:      tc.currEmb,
				},
			}
			cand := VideoCandidate{
				VideoID:         "new_cand",
				WatchabilityPct: tc.candWW,
				Tier:            1,
				DurationSeconds: 200,
				IsEmbeddable:    tc.candEmb,
			}
			got, _ := IsBetterHighlight(cand, curr)
			if got != tc.wantBetter {
				t.Fatalf("IsBetterHighlight() = %v, want %v", got, tc.wantBetter)
			}
		})
	}
}
