package espn

import (
	"encoding/json"
	"testing"
)

func TestRawCompetitorAcceptsNumericScores(t *testing.T) {
	for _, body := range []string{
		`{"homeAway":"home","score":"1","shootoutScore":4}`,
		`{"homeAway":"home","score":1,"shootoutScore":"4"}`,
	} {
		var c RawCompetitor
		if err := json.Unmarshal([]byte(body), &c); err != nil {
			t.Fatalf("%s: %v", body, err)
		}
		score, pens := parseCompetitorScores(c, true)
		if c.HomeAway != "home" || score == nil || *score != 1 || pens == nil || *pens != 4 {
			t.Fatalf("%s: got %+v score=%v pens=%v", body, c, score, pens)
		}
	}
}
