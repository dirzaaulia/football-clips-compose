package enggate

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// VerifyOpenSpec validates OpenSpec metadata, specs, JSON schemas, and fixtures.
func VerifyOpenSpec(rootDir string, p Policy) []Violation {
	var out []Violation
	specRoot := filepath.Join(rootDir, filepath.FromSlash(p.OpenSpecRoot))
	if _, err := os.Stat(specRoot); os.IsNotExist(err) {
		return []Violation{{
			RuleID: "ENG007", Severity: "error", File: p.OpenSpecRoot, Line: 1,
			Message: "openspec root directory is missing",
		}}
	}

	configPath := filepath.Join(specRoot, "config.yaml")
	projectYAML := filepath.Join(specRoot, "project.yaml")
	if _, err := os.Stat(configPath); os.IsNotExist(err) {
		if _, err2 := os.Stat(projectYAML); os.IsNotExist(err2) {
			out = append(out, Violation{
				RuleID: "ENG007", Severity: "error", File: filepath.ToSlash(filepath.Join(p.OpenSpecRoot, "config.yaml")), Line: 1,
				Message: "missing openspec/config.yaml or openspec/project.yaml",
			})
		}
	}

	out = append(out, verifySpecsMarkdown(rootDir, p)...)
	out = append(out, verifyContractJSONFiles(rootDir, p.OpenSpecContracts, ".schema.json", true)...)
	if p.OpenSpecFixtures != "" {
		if _, err := os.Stat(filepath.Join(rootDir, filepath.FromSlash(p.OpenSpecFixtures))); err == nil {
			out = append(out, verifyContractJSONFiles(rootDir, p.OpenSpecFixtures, ".json", false)...)
			out = append(out, validateContractsAgainstFixtures(rootDir, p)...)
		}
	}
	out = append(out, verifyChangesIntegrity(rootDir, p)...)
	return out
}

func validateContractsAgainstFixtures(rootDir string, p Policy) []Violation {
	absSchemas := filepath.Join(rootDir, filepath.FromSlash(p.OpenSpecContracts))
	absFixtures := filepath.Join(rootDir, filepath.FromSlash(p.OpenSpecFixtures))
	schemas, err := os.ReadDir(absSchemas)
	if err != nil {
		return nil
	}
	var out []Violation
	for _, entry := range schemas {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".schema.json") {
			continue
		}
		stem := strings.TrimSuffix(entry.Name(), ".schema.json")
		out = append(out, validateSchemaFixturePair(absSchemas, absFixtures, p, stem)...)
	}
	return out
}

func validateSchemaFixturePair(absSchemas, absFixtures string, p Policy, stem string) []Violation {
	schemaRel := p.OpenSpecContracts + "/" + stem + ".schema.json"
	fixtureRel := p.OpenSpecFixtures + "/" + stem + ".json"
	schemaBytes, sErr := os.ReadFile(filepath.Clean(filepath.Join(absSchemas, stem+".schema.json")))
	fixtureBytes, fErr := os.ReadFile(filepath.Clean(filepath.Join(absFixtures, stem+".json")))
	if fErr != nil {
		return []Violation{{
			RuleID: "ENG007", Severity: "error", File: schemaRel, Line: 1,
			Message: fmt.Sprintf("missing golden fixture %s", fixtureRel),
		}}
	}
	if sErr != nil {
		return nil
	}
	var schemaDoc map[string]any
	var fixtureDoc any
	if json.Unmarshal(schemaBytes, &schemaDoc) != nil || json.Unmarshal(fixtureBytes, &fixtureDoc) != nil {
		return nil
	}
	errs := ValidateJSONAgainstSchema(fixtureDoc, schemaDoc)
	out := make([]Violation, 0, len(errs))
	for _, msg := range errs {
		out = append(out, Violation{RuleID: "ENG007", Severity: "error", File: fixtureRel, Line: 1, Message: msg})
	}
	return out
}

func verifySpecsMarkdown(rootDir string, p Policy) []Violation {
	var out []Violation
	specsDir := filepath.Join(rootDir, filepath.FromSlash(p.OpenSpecRoot), "specs")
	entries, err := os.ReadDir(specsDir)
	if err != nil {
		return []Violation{{
			RuleID: "ENG007", Severity: "error", File: p.OpenSpecRoot + "/specs", Line: 1,
			Message: "openspec/specs directory is missing",
		}}
	}
	for _, entry := range entries {
		if !entry.IsDir() || entry.Name() == "contracts" {
			continue
		}
		specFile := filepath.Join(specsDir, entry.Name(), "spec.md")
		rel := p.OpenSpecRoot + "/specs/" + entry.Name() + "/spec.md"
		raw, readErr := os.ReadFile(filepath.Clean(specFile))
		if readErr != nil || len(strings.TrimSpace(string(raw))) == 0 {
			out = append(out, Violation{
				RuleID: "ENG007", Severity: "error", File: rel, Line: 1,
				Message: "missing or empty OpenSpec domain spec.md",
			})
		}
	}
	return out
}

func verifyContractJSONFiles(rootDir, relDir, suffix string, requireSchema bool) []Violation {
	var out []Violation
	absDir := filepath.Join(rootDir, filepath.FromSlash(relDir))
	entries, err := os.ReadDir(absDir)
	if err != nil {
		return []Violation{{
			RuleID: "ENG007", Severity: "error", File: relDir, Line: 1,
			Message: fmt.Sprintf("missing contracts directory %s", relDir),
		}}
	}
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), suffix) {
			continue
		}
		rel := relDir + "/" + entry.Name()
		raw, readErr := os.ReadFile(filepath.Clean(filepath.Join(absDir, entry.Name())))
		if readErr != nil {
			out = append(out, Violation{RuleID: "ENG007", Severity: "error", File: rel, Line: 1, Message: readErr.Error()})
			continue
		}
		var doc map[string]any
		if jsonErr := json.Unmarshal(raw, &doc); jsonErr != nil {
			out = append(out, Violation{
				RuleID: "ENG007", Severity: "error", File: rel, Line: 1,
				Message: fmt.Sprintf("invalid JSON: %v", jsonErr),
			})
			continue
		}
		if requireSchema {
			if _, ok := doc["properties"]; !ok {
				out = append(out, Violation{
					RuleID: "ENG007", Severity: "error", File: rel, Line: 1,
					Message: "JSON schema must declare 'properties'",
				})
			}
		}
	}
	return out
}

func verifyChangesIntegrity(rootDir string, p Policy) []Violation {
	var out []Violation
	changesDir := filepath.Join(rootDir, filepath.FromSlash(p.OpenSpecRoot), "changes")
	entries, err := os.ReadDir(changesDir)
	if err != nil {
		return nil
	}
	for _, entry := range entries {
		if !entry.IsDir() || entry.Name() == "archive" {
			continue
		}
		prop := filepath.Join(changesDir, entry.Name(), "proposal.md")
		tasks := filepath.Join(changesDir, entry.Name(), "tasks.md")
		if _, err1 := os.Stat(prop); err1 != nil {
			out = append(out, Violation{
				RuleID: "ENG007", Severity: "error", File: p.OpenSpecRoot + "/changes/" + entry.Name(), Line: 1,
				Message: "active OpenSpec change is missing proposal.md",
			})
		}
		if _, err2 := os.Stat(tasks); err2 != nil {
			out = append(out, Violation{
				RuleID: "ENG007", Severity: "error", File: p.OpenSpecRoot + "/changes/" + entry.Name(), Line: 1,
				Message: "active OpenSpec change is missing tasks.md",
			})
		}
	}
	return out
}
