package enggate

import (
	"regexp"
	"strings"
)

// tinyTextRe matches Tailwind arbitrary font sizes below 12px, e.g. text-[10px].
var tinyTextRe = regexp.MustCompile(`text-\[(?:[0-9]|10|11)(?:\.[0-9]+)?px\]`)

// inspectTinyText enforces ENG011: readable web copy must be at least text-xs (12px).
func inspectTinyText(rel, line string, lineNum int) []Violation {
	if !strings.HasPrefix(rel, "web/src/") {
		return nil
	}
	if !(strings.HasSuffix(rel, ".tsx") || strings.HasSuffix(rel, ".ts")) {
		return nil
	}
	loc := tinyTextRe.FindString(line)
	if loc == "" {
		return nil
	}
	return []Violation{{
		RuleID: "ENG011", Severity: "error", File: rel, Line: lineNum,
		Message: "font size " + loc + " is below the 12px minimum; use text-xs or larger",
	}}
}
