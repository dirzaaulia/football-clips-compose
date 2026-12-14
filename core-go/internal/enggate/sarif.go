package enggate

import (
	"encoding/json"
	"fmt"
	"strings"
)

type sarifLog struct {
	Schema  string     `json:"$schema"`
	Version string     `json:"version"`
	Runs    []sarifRun `json:"runs"`
}

type sarifRun struct {
	Tool    sarifTool     `json:"tool"`
	Results []sarifResult `json:"results"`
}

type sarifTool struct {
	Driver sarifDriver `json:"driver"`
}

type sarifDriver struct {
	Name  string      `json:"name"`
	Rules []sarifRule `json:"rules"`
}

type sarifRule struct {
	ID               string           `json:"id"`
	ShortDescription sarifTextMessage `json:"shortDescription"`
}

type sarifResult struct {
	RuleID    string           `json:"ruleId"`
	Level     string           `json:"level"`
	Message   sarifTextMessage `json:"message"`
	Locations []sarifLocation  `json:"locations"`
}

type sarifTextMessage struct {
	Text string `json:"text"`
}

type sarifLocation struct {
	PhysicalLocation sarifPhysicalLocation `json:"physicalLocation"`
}

type sarifPhysicalLocation struct {
	ArtifactLocation sarifArtifactLocation `json:"artifactLocation"`
	Region           sarifRegion           `json:"region"`
}

type sarifArtifactLocation struct {
	URI string `json:"uri"`
}

type sarifRegion struct {
	StartLine int `json:"startLine"`
}

// FormatReport renders a Report as human text, JSON, or GitHub-compatible SARIF 2.1.0.
func FormatReport(r Report, format string) (string, error) {
	switch strings.ToLower(format) {
	case "json":
		b, err := json.MarshalIndent(r, "", "  ")
		return string(b), err
	case "sarif":
		return formatSARIF(r)
	default:
		var b strings.Builder
		b.WriteString(fmt.Sprintf("eng-gate [%s]: scanned %d files, %d violation(s)\n", r.Project, r.FilesScanned, len(r.Violations)))
		for _, v := range r.Violations {
			b.WriteString(fmt.Sprintf("  [%s] %s:%d - %s\n", v.RuleID, v.File, v.Line, v.Message))
		}
		return b.String(), nil
	}
}

func formatSARIF(r Report) (string, error) {
	rules := []sarifRule{
		{ID: "ENG001", ShortDescription: sarifTextMessage{Text: "Source file line budget exceeded"}},
		{ID: "ENG002", ShortDescription: sarifTextMessage{Text: "Forbidden legacy host or secret literal"}},
		{ID: "ENG003", ShortDescription: sarifTextMessage{Text: "Forbidden wildcard import"}},
		{ID: "ENG004", ShortDescription: sarifTextMessage{Text: "Forbidden circular spinner"}},
		{ID: "ENG005", ShortDescription: sarifTextMessage{Text: "Forbidden raw Unicode emoji"}},
		{ID: "ENG006", ShortDescription: sarifTextMessage{Text: "Agent instruction mirror drift"}},
		{ID: "ENG007", ShortDescription: sarifTextMessage{Text: "OpenSpec specification or contract error"}},
		{ID: "ENG008", ShortDescription: sarifTextMessage{Text: "Function line budget or ratchet exceeded"}},
		{ID: "ENG009", ShortDescription: sarifTextMessage{Text: "Workflow third-party action is not pinned to a 40-char commit SHA"}},
		{ID: "ENG010", ShortDescription: sarifTextMessage{Text: "Hardcoded secret or release test-ID fallback detected"}},
	}
	results := make([]sarifResult, 0, len(r.Violations))
	for _, v := range r.Violations {
		line := v.Line
		if line < 1 {
			line = 1
		}
		results = append(results, sarifResult{
			RuleID:  v.RuleID,
			Level:   "error",
			Message: sarifTextMessage{Text: v.Message},
			Locations: []sarifLocation{{
				PhysicalLocation: sarifPhysicalLocation{
					ArtifactLocation: sarifArtifactLocation{URI: v.File},
					Region:           sarifRegion{StartLine: line},
				},
			}},
		})
	}
	doc := sarifLog{
		Schema:  "https://json.schemastore.org/sarif-2.1.0.json",
		Version: "2.1.0",
		Runs: []sarifRun{{
			Tool:    sarifTool{Driver: sarifDriver{Name: "eng-gate", Rules: rules}},
			Results: results,
		}},
	}
	b, err := json.MarshalIndent(doc, "", "  ")
	return string(b), err
}
