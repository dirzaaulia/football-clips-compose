package daemon

import (
	"strings"
	"testing"
)

func TestDecodeVideoStatesAndRestrictionPatch(t *testing.T) {
	body := `{"items":[
	 {"id":"blocked","contentDetails":{"regionRestriction":{"blocked":["DE","AT"]}},"status":{"embeddable":true}},
	 {"id":"open","contentDetails":{},"status":{"embeddable":true}},
	 {"id":"noembed","contentDetails":{},"status":{"embeddable":false}}]}`
	states, err := decodeVideoStates(strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	if p := restrictionPatch(states["blocked"]); p["blocked"] == nil || p["allowed"] != nil || p["embeddable"] != nil {
		t.Fatalf("blocked patch = %v", p)
	}
	if p := restrictionPatch(states["open"]); p != nil {
		t.Fatalf("an unrestricted video must not lift stored limits, got %v", p)
	}
	if p := restrictionPatch(states["noembed"]); p["embeddable"] != false {
		t.Fatalf("noembed patch = %v", p)
	}
}
