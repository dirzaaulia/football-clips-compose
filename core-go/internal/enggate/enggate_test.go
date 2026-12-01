package enggate

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLoadPolicyAndCheckViolations(t *testing.T) {
	tmp := t.TempDir()
	mustWrite := func(rel, content string) {
		p := filepath.Join(tmp, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}

	mustWrite("AGENTS.md", "# Rules\n")
	mustWrite("CLAUDE.md", "# Rules\n")
	mustWrite("policy.yaml", `version: "1.0"
project: "TestApp"
budgets:
  max_file_lines: 3
  viewmodel_max_lines: 2
scan_roots:
  - "src"
extensions:
  - ".ts"
forbidden_literals:
  - "legacyhost"
agents_sync:
  source: "AGENTS.md"
  targets:
    - "CLAUDE.md"
openspec:
  enabled: false
`)
	mustWrite("src/bad.ts", "import * as x from 'y';\nconst a = 'legacyhost';\nconst b = 2;\nconst c = 3;\n")
	mustWrite("src/ok.ts", "export const ok = 1;\n")

	report, err := RunChecks(tmp, "policy.yaml")
	if err != nil {
		t.Fatalf("RunChecks error: %v", err)
	}
	if report.FilesScanned != 2 {
		t.Fatalf("expected 2 files scanned, got %d", report.FilesScanned)
	}
	if report.Passed() {
		t.Fatal("expected policy violations to be detected")
	}

	sarif, err := FormatReport(report, "sarif")
	if err != nil || !strings.Contains(sarif, "ENG002") || !strings.Contains(sarif, "ENG003") {
		t.Fatalf("expected SARIF output containing ENG002 and ENG003, got err=%v", err)
	}
}

func TestSyncAgentsDetectsAndFixesDrift(t *testing.T) {
	tmp := t.TempDir()
	_ = os.WriteFile(filepath.Join(tmp, "AGENTS.md"), []byte("# Canonical\n"), 0644)
	_ = os.WriteFile(filepath.Join(tmp, "CLAUDE.md"), []byte("# Stale\n"), 0644)
	_ = os.WriteFile(filepath.Join(tmp, "policy.yaml"), []byte("agents_sync:\n  source: \"AGENTS.md\"\n  targets:\n    - \"CLAUDE.md\"\n"), 0644)

	drifted, err := SyncAgents(tmp, "policy.yaml", true)
	if err != nil || len(drifted) != 1 || drifted[0] != "CLAUDE.md" {
		t.Fatalf("expected CLAUDE.md drift, got %v err=%v", drifted, err)
	}

	updated, err := SyncAgents(tmp, "policy.yaml", false)
	if err != nil || len(updated) != 1 {
		t.Fatalf("expected sync to update CLAUDE.md, got %v err=%v", updated, err)
	}

	after, err := SyncAgents(tmp, "policy.yaml", true)
	if err != nil || len(after) != 0 {
		t.Fatalf("expected 0 drifted files after sync, got %v err=%v", after, err)
	}
}
