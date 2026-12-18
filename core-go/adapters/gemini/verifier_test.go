package gemini

import "testing"

func TestDecodeVerdictAcceptsObjectAndArray(t *testing.T) {
	obj := `{"candidates":[{"content":{"parts":[{"text":"{\"kind\":\"press\",\"goals_shown\":0,\"confidence\":1,\"reason\":\"x\"}"}]}}]}`
	arr := `{"candidates":[{"content":{"parts":[{"text":"[{\"kind\":\"single_clip\",\"goals_shown\":1,\"confidence\":0.9,\"reason\":\"x\"}]"}]}}]}`
	for raw, want := range map[string]string{obj: "press", arr: "single_clip"} {
		got, err := decodeVerdict([]byte(raw), "m")
		if err != nil || got.Kind != want {
			t.Fatalf("got %+v err %v want %s", got, err, want)
		}
	}
}
