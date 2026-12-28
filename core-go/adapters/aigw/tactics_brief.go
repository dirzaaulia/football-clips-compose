package aigw

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

var _ ports.TacticalBriefGenerator = (*Client)(nil)

type rawTacticalBriefJSON struct {
	Headline  string   `json:"headline"`
	Summary   string   `json:"summary"`
	KeyPoints []string `json:"key_points"`
}

// SynthesizeTacticalBrief generates an AI tactical summary strictly anchored on computed match metrics.
func (c *Client) SynthesizeTacticalBrief(
	ctx context.Context,
	tactics domain.MatchTactics,
) (*domain.AiTacticalBrief, error) {
	if c.IsCircuitOpen() {
		return nil, fmt.Errorf("ai gateway circuit open")
	}
	reqCtx, cancel := context.WithTimeout(ctx, 6*time.Second)
	defer cancel()

	prompt := buildGroundedTacticsPrompt(tactics)
	reqBody, err := json.Marshal(chatCompletionReq{
		Model:     "auto",
		MaxTokens: 450,
		Messages: []chatMessage{
			{
				Role: "system",
				Content: "You are a data-strict football tactical analyst. Cite ONLY numbers provided in the prompt. " +
					"Never invent stats, teams, or player names. Respond with strict JSON only.",
			},
			{Role: "user", Content: prompt},
		},
	})
	if err != nil {
		return nil, err
	}

	raw, err := c.postCompletion(reqCtx, reqBody)
	if err != nil {
		c.recordFailure()
		return nil, fmt.Errorf("tactics brief request: %w", err)
	}
	c.recordSuccess()

	var parsed rawTacticalBriefJSON
	if err := json.Unmarshal([]byte(stripMarkdownJSONFence(raw)), &parsed); err != nil {
		return nil, fmt.Errorf("parse tactics brief: %w", err)
	}
	if strings.TrimSpace(parsed.Headline) == "" || strings.TrimSpace(parsed.Summary) == "" {
		return nil, fmt.Errorf("empty tactics brief fields")
	}
	return &domain.AiTacticalBrief{
		Source:      "ai_tactical_brief",
		Headline:    strings.TrimSpace(parsed.Headline),
		Summary:     strings.TrimSpace(parsed.Summary),
		KeyPoints:   parsed.KeyPoints,
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
	}, nil
}

func buildGroundedTacticsPrompt(t domain.MatchTactics) string {
	var topNames []string
	for i := 0; i < len(t.PlayerRatings) && i < 3; i++ {
		p := t.PlayerRatings[i]
		topNames = append(topNames, fmt.Sprintf("%s (est. %.1f rating, %dG, %dA)", p.Name, p.Rating, p.Goals, p.Assists))
	}
	xgNote := "boxscore-estimated xG (no shot locations available — label clearly as estimated)"
	if t.DataTier == domain.Tier1Spatial {
		xgNote = "shot-geometry estimated xG (modeled, not official tracking xG — label clearly as estimated)"
	}
	return fmt.Sprintf(
		"Match: %s %d-%d %s (%s, tier=%s).\n"+
			"Estimated xG (%s): Home=%.2f (%d shots, %d on target) vs Away=%.2f (%d shots, %d on target).\n"+
			"Zone Control: available=%t, Zone14 Home=%.1f%%, Away=%.1f%%, FinalThird=%d vs %d.\n"+
			"Notable Players (ratings are estimated): %s.\n"+
			`Keep tone plain, factual, and balanced (no hype/jargon). Return JSON: {"headline":"max 12 words","summary":"2-3 grounded sentences","key_points":["point 1","point 2","point 3"]}`,
		t.HomeTeam.Name, t.HomeTeam.Score, t.AwayTeam.Score, t.AwayTeam.Name, t.CompetitionCode, t.DataTier,
		xgNote, t.XGSummary.Home, t.XGSummary.HomeShots, t.XGSummary.HomeOnTarget,
		t.XGSummary.Away, t.XGSummary.AwayShots, t.XGSummary.AwayOnTarget,
		t.ZoneControl.Available, t.ZoneControl.Zone14HomePct, t.ZoneControl.Zone14AwayPct,
		t.ZoneControl.FinalThirdEntriesHome, t.ZoneControl.FinalThirdEntriesAway,
		strings.Join(topNames, "; "),
	)
}
