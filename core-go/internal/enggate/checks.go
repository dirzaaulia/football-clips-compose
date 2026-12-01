package enggate

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// RunChecks executes all configured policy, agent sync, and OpenSpec checks.
func RunChecks(rootDir, policyPath string) (Report, error) {
	p, err := LoadPolicy(rootDir, policyPath)
	if err != nil {
		return Report{}, err
	}
	files, err := collectSourceFiles(rootDir, p)
	if err != nil {
		return Report{}, fmt.Errorf("collect source files: %w", err)
	}

	report := Report{
		Project:      p.Project,
		FilesScanned: len(files),
	}

	for _, rel := range files {
		abs := filepath.Join(rootDir, filepath.FromSlash(rel))
		raw, readErr := os.ReadFile(abs)
		if readErr != nil {
			return Report{}, fmt.Errorf("read %s: %w", rel, readErr)
		}
		report.Violations = append(report.Violations, inspectFile(rel, string(raw), p)...)
	}

	if syncViolations, syncErr := VerifyAgentsSync(rootDir, p); syncErr == nil {
		report.Violations = append(report.Violations, syncViolations...)
	} else {
		report.Violations = append(report.Violations, Violation{
			RuleID: "ENG006", Severity: "error", File: p.AgentsSource, Line: 1, Message: syncErr.Error(),
		})
	}

	if p.OpenSpecEnabled {
		report.Violations = append(report.Violations, VerifyOpenSpec(rootDir, p)...)
	}

	return report, nil
}

func inspectFile(rel, content string, p Policy) []Violation {
	var out []Violation
	lines := strings.Split(strings.TrimSuffix(strings.ReplaceAll(content, "\r\n", "\n"), "\n"), "\n")
	if content == "" {
		lines = nil
	}

	limit, ruleID := fileBudgetFor(rel, p)
	if len(lines) > limit {
		out = append(out, Violation{
			RuleID:   ruleID,
			Severity: "error",
			File:     rel,
			Line:     len(lines),
			Message:  fmt.Sprintf("file has %d lines (max allowed %d)", len(lines), limit),
		})
	}

	testFile := isTestSource(rel)
	isWildcardLang := strings.HasSuffix(rel, ".kt") || strings.HasSuffix(rel, ".ts") || strings.HasSuffix(rel, ".tsx")

	for idx, line := range lines {
		lineNum := idx + 1
		lower := strings.ToLower(line)
		for _, forbidden := range p.ForbiddenLiterals {
			if strings.Contains(lower, forbidden) {
				out = append(out, Violation{
					RuleID: "ENG002", Severity: "error", File: rel, Line: lineNum,
					Message: fmt.Sprintf("forbidden literal %q detected", forbidden),
				})
			}
		}
		if isWildcardLang && wildcardImportRe.MatchString(line) {
			out = append(out, Violation{
				RuleID: "ENG003", Severity: "error", File: rel, Line: lineNum,
				Message: "wildcard import is forbidden; use explicit imports",
			})
		}
		if !testFile {
			for _, spinner := range p.ForbiddenSpinners {
				if strings.Contains(line, spinner) {
					out = append(out, Violation{
						RuleID: "ENG004", Severity: "error", File: rel, Line: lineNum,
						Message: fmt.Sprintf("circular spinner %q is forbidden; use 1:1 shimmer skeletons", spinner),
					})
				}
			}
			if containsEmojiRune(line) {
				out = append(out, Violation{
					RuleID: "ENG005", Severity: "error", File: rel, Line: lineNum,
					Message: "raw Unicode emoji is forbidden in production code; use vector icons or ASCII tokens",
				})
			}
		}
	}
	return out
}

func fileBudgetFor(rel string, p Policy) (int, string) {
	base := filepath.Base(rel)
	if strings.HasSuffix(base, "ViewModel.kt") && p.ViewModelMaxLines > 0 {
		return p.ViewModelMaxLines, "ENG001"
	}
	if goCmdMainRe.MatchString(rel) && p.GoCmdMainMaxLines > 0 {
		return p.GoCmdMainMaxLines, "ENG001"
	}
	return p.MaxFileLines, "ENG001"
}
