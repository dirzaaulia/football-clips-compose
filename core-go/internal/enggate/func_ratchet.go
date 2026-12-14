package enggate

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
)

// FuncBaselineFile persists grandfathered >maxLines functions for strict ratcheting.
type FuncBaselineFile struct {
	MaxFunctionLines int            `json:"max_function_lines"`
	Functions        map[string]int `json:"functions"`
}

// LoadFuncBaseline loads the function-length baseline map, returning empty when absent.
func LoadFuncBaseline(rootDir, relPath string) (map[string]int, error) {
	if relPath == "" {
		return map[string]int{}, nil
	}
	abs := relPath
	if !filepath.IsAbs(abs) {
		abs = filepath.Join(rootDir, filepath.FromSlash(relPath))
	}
	raw, err := os.ReadFile(filepath.Clean(abs))
	if os.IsNotExist(err) {
		return map[string]int{}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read baseline %s: %w", abs, err)
	}
	var doc FuncBaselineFile
	if unmarshalErr := json.Unmarshal(raw, &doc); unmarshalErr != nil {
		return nil, fmt.Errorf("parse baseline %s: %w", abs, unmarshalErr)
	}
	if doc.Functions == nil {
		return map[string]int{}, nil
	}
	return doc.Functions, nil
}

// SaveFuncBaseline atomically writes sorted function baseline entries to disk.
func SaveFuncBaseline(rootDir, relPath string, maxLines int, entries map[string]int) error {
	if relPath == "" {
		return nil
	}
	abs := relPath
	if !filepath.IsAbs(abs) {
		abs = filepath.Join(rootDir, filepath.FromSlash(relPath))
	}
	doc := FuncBaselineFile{MaxFunctionLines: maxLines, Functions: entries}
	raw, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal baseline: %w", err)
	}
	return os.WriteFile(abs, append(raw, '\n'), 0o600)
}

// CheckFuncRatchet enforces ENG008 against new or growing >maxLines functions.
func CheckFuncRatchet(rel, content string, maxLines int, baseline map[string]int) []Violation {
	if maxLines <= 0 {
		return nil
	}
	metrics, err := ScanFunctions(rel, content)
	if err != nil {
		return []Violation{{
			RuleID: "ENG008", Severity: "error", File: rel, Line: 1,
			Message: fmt.Sprintf("unable to scan functions: %v", err),
		}}
	}
	keys := disambiguateFuncKeys(rel, metrics)
	var out []Violation
	for idx, m := range metrics {
		if m.Lines <= maxLines {
			continue
		}
		key := keys[idx]
		allowed, grandfathered := baseline[key]
		if !grandfathered {
			out = append(out, Violation{
				RuleID: "ENG008", Severity: "error", File: rel, Line: m.StartLine,
				Message: fmt.Sprintf("function %q is %d lines (max %d); decompose into smaller helpers", m.Name, m.Lines, maxLines),
			})
			continue
		}
		if m.Lines > allowed {
			out = append(out, Violation{
				RuleID: "ENG008", Severity: "error", File: rel, Line: m.StartLine,
				Message: fmt.Sprintf("function %q grew to %d lines (ratchet limit %d, target max %d)", m.Name, m.Lines, allowed, maxLines),
			})
		}
	}
	return out
}

// CollectOverLimitFunctions inventories all non-test functions exceeding p.MaxFunctionLines.
func CollectOverLimitFunctions(rootDir string, p Policy) (map[string]int, error) {
	files, err := collectSourceFiles(rootDir, p)
	if err != nil {
		return nil, err
	}
	entries := make(map[string]int)
	for _, rel := range files {
		if isTestSource(rel) {
			continue
		}
		raw, readErr := os.ReadFile(filepath.Clean(filepath.Join(rootDir, filepath.FromSlash(rel))))
		if readErr != nil {
			return nil, fmt.Errorf("read %s: %w", rel, readErr)
		}
		metrics, scanErr := ScanFunctions(rel, string(raw))
		if scanErr != nil {
			return nil, scanErr
		}
		keys := disambiguateFuncKeys(rel, metrics)
		for idx, m := range metrics {
			if m.Lines > p.MaxFunctionLines {
				entries[keys[idx]] = m.Lines
			}
		}
	}
	return entries, nil
}

func disambiguateFuncKeys(rel string, metrics []funcMetric) []string {
	counts := make(map[string]int, len(metrics))
	keys := make([]string, len(metrics))
	for i, m := range metrics {
		base := rel + "::" + m.Name
		counts[base]++
		if counts[base] == 1 {
			keys[i] = base
		} else {
			keys[i] = base + "#" + strconv.Itoa(counts[base])
		}
	}
	return keys
}
