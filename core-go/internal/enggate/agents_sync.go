package enggate

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// SyncAgents mirrors AGENTS.md cleanly to all configured assistant instruction targets.
func SyncAgents(rootDir, policyPath string, checkOnly bool) ([]string, error) {
	p, err := LoadPolicy(rootDir, policyPath)
	if err != nil {
		return nil, err
	}
	srcPath := filepath.Join(rootDir, filepath.FromSlash(p.AgentsSource))
	srcBytes, err := os.ReadFile(filepath.Clean(srcPath))
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", p.AgentsSource, err)
	}

	var drifted []string
	for _, relTarget := range p.AgentsTargets {
		targetPath, err := resolveInRoot(rootDir, relTarget)
		if err != nil {
			return nil, err
		}
		existing, readErr := os.ReadFile(targetPath) //nolint:gosec // G304: validated by resolveInRoot
		if readErr == nil && bytes.Equal(existing, srcBytes) {
			continue
		}
		if checkOnly {
			drifted = append(drifted, relTarget)
			continue
		}
		if err := os.MkdirAll(filepath.Dir(targetPath), 0o750); err != nil {
			return nil, fmt.Errorf("mkdir %s: %w", relTarget, err)
		}
		if err := os.WriteFile(targetPath, srcBytes, 0o600); err != nil { //nolint:gosec // G703: targetPath validated by resolveInRoot
			return nil, fmt.Errorf("write %s: %w", relTarget, err)
		}
		drifted = append(drifted, relTarget)
	}
	return drifted, nil
}

// resolveInRoot joins a policy-relative path onto rootDir and rejects any path
// that escapes the repository root (e.g. "../").
func resolveInRoot(rootDir, rel string) (string, error) {
	full := filepath.Clean(filepath.Join(rootDir, filepath.FromSlash(rel)))
	inside, err := filepath.Rel(filepath.Clean(rootDir), full)
	if err != nil || inside == ".." || strings.HasPrefix(inside, ".."+string(filepath.Separator)) {
		return "", fmt.Errorf("agents target %q escapes repository root", rel)
	}
	return full, nil
}

// VerifyAgentsSync checks whether all mirror files match AGENTS.md byte-for-byte.
func VerifyAgentsSync(rootDir string, p Policy) ([]Violation, error) {
	srcPath := filepath.Join(rootDir, filepath.FromSlash(p.AgentsSource))
	srcBytes, err := os.ReadFile(filepath.Clean(srcPath))
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", p.AgentsSource, err)
	}

	var out []Violation
	for _, relTarget := range p.AgentsTargets {
		targetPath := filepath.Join(rootDir, filepath.FromSlash(relTarget))
		existing, readErr := os.ReadFile(filepath.Clean(targetPath))
		if readErr != nil || !bytes.Equal(existing, srcBytes) {
			out = append(out, Violation{
				RuleID:   "ENG006",
				Severity: "error",
				File:     relTarget,
				Line:     1,
				Message:  fmt.Sprintf("%s is out of sync with %s; run 'eng-gate sync-agents'", relTarget, p.AgentsSource),
			})
		}
	}
	return out, nil
}
