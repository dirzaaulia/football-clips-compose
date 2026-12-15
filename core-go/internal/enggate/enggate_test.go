package enggate

import (
	"encoding/json"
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

func TestValidateJSONAgainstSchemaValidAndInvalid(t *testing.T) {
	schemaJSON := `{
		"$defs": { "tag": { "type": "string", "minLength": 2, "maxLength": 8 } },
		"type": "object",
		"required": ["id", "status", "score", "created_at", "url", "tags"],
		"additionalProperties": false,
		"properties": {
			"id": { "type": "integer", "minimum": 1, "maximum": 999 },
			"status": { "type": "string", "enum": ["LIVE", "FINISHED"] },
			"score": { "type": ["integer", "null"], "minimum": 0 },
			"created_at": { "type": "string", "format": "date-time" },
			"url": { "type": "string", "format": "uri" },
			"tags": { "type": "array", "items": { "$ref": "#/$defs/tag" } }
		}
	}`
	var schema map[string]any
	if err := json.Unmarshal([]byte(schemaJSON), &schema); err != nil {
		t.Fatal(err)
	}
	var validDoc, badDoc any
	_ = json.Unmarshal([]byte(`{"id":7,"status":"LIVE","score":null,"created_at":"2026-12-01T12:00:00Z","url":"https://fc.dirzaaulia.com","tags":["pl","cl"]}`), &validDoc)
	if errs := ValidateJSONAgainstSchema(validDoc, schema); len(errs) != 0 {
		t.Fatalf("expected valid payload, got %v", errs)
	}
	if errs := ValidateJSONAgainstSchema(map[string]any{}, schema); len(errs) != 6 {
		t.Fatalf("expected 6 required errors on empty object, got %v", errs)
	}
	_ = json.Unmarshal([]byte(`{"id":0,"status":"BAD","score":"nope","created_at":"bad","url":"not-uri","tags":["x"],"extra":true}`), &badDoc)
	errs := ValidateJSONAgainstSchema(badDoc, schema)
	joined := strings.Join(errs, " | ")
	for _, want := range []string{"minimum", "enum", "expected type", "date-time", "URI", "minLength", "additional"} {
		if !strings.Contains(joined, want) {
			t.Fatalf("expected error containing %q in %s", want, joined)
		}
	}
}

func TestVerifyOpenSpecRealRepoContractsAndFixtures(t *testing.T) {
	repoRoot := filepath.Join("..", "..", "..")
	p, err := LoadPolicy(repoRoot, "policy.yaml")
	if err != nil {
		t.Fatalf("LoadPolicy error: %v", err)
	}
	violations := VerifyOpenSpec(repoRoot, p)
	if len(violations) != 0 {
		t.Fatalf("expected 0 OpenSpec contract/fixture violations, got %+v", violations)
	}
}

func TestInspectTinyText(t *testing.T) {
	cases := []struct {
		name string
		rel  string
		line string
		want int
	}{
		{"flags 10px in web tsx", "web/src/components/A.tsx", `<span className="text-[10px]">x</span>`, 1},
		{"flags 11px", "web/src/lib/a.ts", `"text-[11px]"`, 1},
		{"allows 12px arbitrary", "web/src/components/A.tsx", `"text-[12px]"`, 0},
		{"allows text-xs", "web/src/components/A.tsx", `"text-xs"`, 0},
		{"ignores non-web files", "composeApp/src/A.kt", `"text-[10px]"`, 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := len(inspectTinyText(tc.rel, tc.line, 1)); got != tc.want {
				t.Fatalf("got %d violations, want %d", got, tc.want)
			}
		})
	}
}
