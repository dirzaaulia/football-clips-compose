package main

import "testing"

func TestFormatVersionName(t *testing.T) {
	props := map[string]string{"VERSION_MAJOR": "3", "VERSION_MINOR": "2", "VERSION_PATCH": "1"}
	tests := []struct {
		track string
		want  string
	}{
		{"production", "3.2.1 (89832639)"},
		{"beta", "3.2.1-beta.89832639"},
		{"alpha", "3.2.1-alpha.89832639"},
		{"internal", "3.2.1-internal.89832639"},
	}
	for _, tt := range tests {
		if got := formatVersionName(props, tt.track, 89832639); got != tt.want {
			t.Errorf("formatVersionName(%q) = %q, want %q", tt.track, got, tt.want)
		}
	}
}
