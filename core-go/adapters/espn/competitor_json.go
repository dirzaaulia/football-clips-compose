package espn

import (
	"encoding/json"
	"fmt"
	"strings"
)

// UnmarshalJSON accepts scores sent as text or as numbers: ESPN switches to numbers during shootouts,
// which used to fail the whole scoreboard decode.
func (c *RawCompetitor) UnmarshalJSON(data []byte) error {
	type plain RawCompetitor
	aux := struct {
		*plain
		Score         json.RawMessage `json:"score"`
		ShootoutScore json.RawMessage `json:"shootoutScore"`
	}{plain: (*plain)(c)}
	if err := json.Unmarshal(data, &aux); err != nil {
		return fmt.Errorf("decode competitor: %w", err)
	}
	c.Score, c.ShootoutScore = scoreText(aux.Score), scoreText(aux.ShootoutScore)
	return nil
}

func scoreText(raw json.RawMessage) *string {
	if len(raw) == 0 || string(raw) == "null" {
		return nil
	}
	var text string
	if err := json.Unmarshal(raw, &text); err != nil {
		var number json.Number
		if json.Unmarshal(raw, &number) != nil {
			return nil // an object or other shape carries no usable score
		}
		text = strings.TrimSuffix(number.String(), ".0")
	}
	return &text
}
