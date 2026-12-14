package enggate

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

var (
	sha40PinRe        = regexp.MustCompile(`@[0-9a-f]{40}$`)
	awsAccessKey      = regexp.MustCompile(`AKIA[0-9A-Z]{16}`)
	ifBlankCallToken  = ".if" + "Blank"
	testAdConfigToken = "AdConfiguration." + "TEST_"
	pemKeyMarkers     = []string{
		"-----begin " + "private key-----",
		"-----begin " + "rsa private key-----",
		"-----begin " + "ec private key-----",
	}
)

// VerifyWorkflowActionPins enforces ENG009 (40-char SHA pinning on GitHub Actions uses: lines).
func VerifyWorkflowActionPins(rootDir string) []Violation {
	patterns := []string{
		filepath.Join(rootDir, ".github", "workflows", "*.yml"),
		filepath.Join(rootDir, ".github", "workflows", "*.yaml"),
		filepath.Join(rootDir, "blueprint", "starter-pack", "templates", "*.yml"),
		filepath.Join(rootDir, "blueprint", "starter-pack", "templates", "*.yaml"),
	}
	seen := make(map[string]struct{})
	var paths []string
	for _, pat := range patterns {
		matches, _ := filepath.Glob(pat)
		for _, m := range matches {
			if _, ok := seen[m]; !ok {
				seen[m] = struct{}{}
				paths = append(paths, m)
			}
		}
	}
	sort.Strings(paths)

	var out []Violation
	for _, abs := range paths {
		out = append(out, inspectWorkflowFile(rootDir, abs)...)
	}
	return out
}

func inspectWorkflowFile(rootDir, abs string) []Violation {
	raw, err := os.ReadFile(filepath.Clean(abs))
	if err != nil {
		return nil
	}
	rel, err := filepath.Rel(rootDir, abs)
	if err != nil {
		rel = abs
	}
	rel = filepath.ToSlash(rel)

	var out []Violation
	lines := strings.Split(strings.ReplaceAll(string(raw), "\r\n", "\n"), "\n")
	for idx, line := range lines {
		if ref, ok := extractWorkflowUsesRef(line); ok && !isAllowedActionRef(ref) {
			out = append(out, Violation{
				RuleID: "ENG009", Severity: "error", File: rel, Line: idx + 1,
				Message: fmt.Sprintf("workflow action %q must pin a 40-char hex commit SHA", ref),
			})
		}
	}
	return out
}

func extractWorkflowUsesRef(line string) (string, bool) {
	trimmed := strings.TrimSpace(line)
	if trimmed == "" || strings.HasPrefix(trimmed, "#") {
		return "", false
	}
	trimmed = strings.TrimSpace(strings.TrimPrefix(trimmed, "- "))
	if !strings.HasPrefix(trimmed, "uses:") {
		return "", false
	}
	val := strings.TrimSpace(strings.TrimPrefix(trimmed, "uses:"))
	if hash := strings.IndexByte(val, '#'); hash >= 0 {
		val = strings.TrimSpace(val[:hash])
	}
	val = strings.Trim(val, `"' `)
	return val, val != ""
}

func isAllowedActionRef(ref string) bool {
	if strings.HasPrefix(ref, "./") || strings.HasPrefix(ref, "docker://") {
		return true
	}
	return sha40PinRe.MatchString(ref)
}

func inspectSecurityRules(rel string, lines []string) []Violation {
	isKotlin := strings.HasSuffix(rel, ".kt")
	var out []Violation
	for idx, line := range lines {
		lineNum := idx + 1
		lower := strings.ToLower(line)
		for _, marker := range pemKeyMarkers {
			if strings.Contains(lower, marker) {
				out = append(out, Violation{
					RuleID: "ENG010", Severity: "error", File: rel, Line: lineNum,
					Message: "PEM private key material is forbidden in source files",
				})
			}
		}
		if awsAccessKey.MatchString(line) {
			out = append(out, Violation{
				RuleID: "ENG010", Severity: "error", File: rel, Line: lineNum,
				Message: "AWS access key literal detected; load credentials from environment",
			})
		}
		if isKotlin && strings.Contains(line, ifBlankCallToken) && strings.Contains(line, testAdConfigToken) {
			out = append(out, Violation{
				RuleID: "ENG010", Severity: "error", File: rel, Line: lineNum,
				Message: "unguarded test ad unit .ifBlank fallback risks leaking test ads to release",
			})
		}
	}
	return out
}

// VerifyRuntimeConfigs ensures local runtime configs do not contain mock or placeholder Firebase IDs.
func VerifyRuntimeConfigs(rootDir string) []Violation {
	rel := "androidApp/google-services.json"
	raw, err := os.ReadFile(filepath.Clean(filepath.Join(rootDir, "androidApp", "google-services.json")))
	if err != nil {
		return nil
	}
	lower := strings.ToLower(string(raw))
	mockMarkers := []string{"footballclips-mock", "1234567890", "aizasymock"}
	for _, marker := range mockMarkers {
		if strings.Contains(lower, marker) {
			return []Violation{{
				RuleID:   "ENG010",
				Severity: "error",
				File:     rel,
				Line:     1,
				Message:  fmt.Sprintf("mock Firebase marker %q is forbidden in %s", marker, rel),
			}}
		}
	}
	return nil
}
