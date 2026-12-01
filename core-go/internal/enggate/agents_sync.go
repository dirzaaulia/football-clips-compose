package enggate

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
)

// SyncAgents mirrors AGENTS.md cleanly to all configured assistant instruction targets.
func SyncAgents(rootDir, policyPath string, checkOnly bool) ([]string, error) {
	p, err := LoadPolicy(rootDir, policyPath)
	if err != nil {
		return nil, err
	}
	srcPath := filepath.Join(rootDir, filepath.FromSlash(p.AgentsSource))
	srcBytes, err := os.ReadFile(srcPath)
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", p.AgentsSource, err)
	}

	var drifted []string
	for _, relTarget := range p.AgentsTargets {
		targetPath := filepath.Join(rootDir, filepath.FromSlash(relTarget))
		existing, readErr := os.ReadFile(targetPath)
		if readErr == nil && bytes.Equal(existing, srcBytes) {
			continue
		}
		if checkOnly {
			drifted = append(drifted, relTarget)
			continue
		}
		if err := os.MkdirAll(filepath.Dir(targetPath), 0755); err != nil {
			return nil, fmt.Errorf("mkdir %s: %w", relTarget, err)
		}
		if err := os.WriteFile(targetPath, srcBytes, 0644); err != nil {
			return nil, fmt.Errorf("write %s: %w", relTarget, err)
		}
		drifted = append(drifted, relTarget)
	}
	return drifted, nil
}

// VerifyAgentsSync checks whether all mirror files match AGENTS.md byte-for-byte.
func VerifyAgentsSync(rootDir string, p Policy) ([]Violation, error) {
	srcPath := filepath.Join(rootDir, filepath.FromSlash(p.AgentsSource))
	srcBytes, err := os.ReadFile(srcPath)
	if err != nil {
		return nil, fmt.Errorf("read %s: %w", p.AgentsSource, err)
	}

	var out []Violation
	for _, relTarget := range p.AgentsTargets {
		targetPath := filepath.Join(rootDir, filepath.FromSlash(relTarget))
		existing, readErr := os.ReadFile(targetPath)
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
