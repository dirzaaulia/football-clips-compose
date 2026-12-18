package gemini

import (
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type part map[string]any

type request struct {
	Contents         []map[string]any `json:"contents"`
	GenerationConfig map[string]any   `json:"generationConfig"`
}

const promptTemplate = `You verify football videos. The match is %s %d-%d %s. Watch the video and answer with JSON only: ` +
	`{"kind":"full_highlight|single_clip|preview|press|full_match|other","goals_shown":<number of goals actually shown>,` +
	`"confidence":<0..1>,"reason":"<short>"}. full_highlight = one official video that shows the key moments of this ` +
	`whole match (most or all goals). single_clip = one goal or one moment only. press = interview, press conference or reaction.`

func buildRequest(m domain.Match, videoID string) request {
	home, away := 0, 0
	if m.HomeScore != nil && m.AwayScore != nil {
		home, away = *m.HomeScore, *m.AwayScore
	}
	prompt := fmt.Sprintf(promptTemplate, m.HomeTeamName, home, away, m.AwayTeamName)
	return request{
		Contents: []map[string]any{{"parts": []part{
			{"fileData": map[string]string{"fileUri": "https://www.youtube.com/watch?v=" + videoID}},
			{"text": prompt},
		}}},
		GenerationConfig: map[string]any{
			"responseMimeType": "application/json",
			"mediaResolution":  "MEDIA_RESOLUTION_LOW",
			"temperature":      0,
		},
	}
}
