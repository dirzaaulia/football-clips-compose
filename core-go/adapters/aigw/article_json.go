package aigw

import (
	"encoding/json"
	"strings"
)

// flexString accepts either a JSON string or nested string arrays from free LLM gateways.
type flexString string

func (f *flexString) UnmarshalJSON(data []byte) error {
	var raw any
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	parts := flattenToStrings(raw)
	*f = flexString(strings.TrimSpace(strings.Join(parts, " ")))
	return nil
}

// flexStringSlice accepts a string, []string, or nested [][]string arrays and separates markdown headings.
type flexStringSlice []string

func (f *flexStringSlice) UnmarshalJSON(data []byte) error {
	var raw any
	if err := json.Unmarshal(data, &raw); err != nil {
		return err
	}
	rawItems := flattenToStrings(raw)
	expanded := make([]string, 0, len(rawItems))
	for _, item := range rawItems {
		expanded = append(expanded, splitHeadingBlocks(item)...)
	}
	*f = flexStringSlice(expanded)
	return nil
}

func flattenToStrings(v any) []string {
	switch val := v.(type) {
	case string:
		if trimmed := strings.TrimSpace(val); trimmed != "" {
			return []string{trimmed}
		}
	case []any:
		out := make([]string, 0, len(val))
		for _, elem := range val {
			out = append(out, flattenToStrings(elem)...)
		}
		return out
	}
	return nil
}

func splitHeadingBlocks(block string) []string {
	normalized := strings.ReplaceAll(block, "\r\n", "\n")
	lines := strings.Split(normalized, "\n")
	out := make([]string, 0, len(lines))
	var paraBuf []string
	flushPara := func() {
		if len(paraBuf) > 0 {
			joined := strings.TrimSpace(strings.Join(paraBuf, " "))
			if joined != "" {
				out = append(out, joined)
			}
			paraBuf = nil
		}
	}
	for _, line := range lines {
		t := strings.TrimSpace(line)
		if t == "" {
			flushPara()
			continue
		}
		if strings.HasPrefix(t, "## ") || strings.HasPrefix(t, "### ") {
			flushPara()
			out = append(out, t)
			continue
		}
		paraBuf = append(paraBuf, t)
	}
	flushPara()
	return out
}
