package enggate

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

// Policy defines portable repository engineering guardrails loaded from policy.yaml.
type Policy struct {
	Version            string
	Project            string
	Tier               string
	MaxFileLines       int
	HardCeilingLines   int
	ViewModelMaxLines  int
	GoCmdMainMaxLines  int
	MaxFunctionLines   int
	FuncBaseline       string
	ScanRoots          []string
	Extensions         []string
	IgnorePaths        []string
	ForbiddenLiterals  []string
	ForbiddenSpinners  []string
	AgentsSource       string
	AgentsTargets      []string
	OpenSpecEnabled    bool
	OpenSpecRoot       string
	OpenSpecContracts  string
	OpenSpecFixtures   string
}

// DefaultPolicy returns standard $0 enterprise guardrails when policy.yaml omits fields.
func DefaultPolicy() Policy {
	return Policy{
		Version:           "1.0",
		MaxFileLines:      250,
		HardCeilingLines:  300,
		ViewModelMaxLines: 150,
		GoCmdMainMaxLines: 100,
		MaxFunctionLines:  40,
		FuncBaseline:      ".eng-gate-func-baseline.json",
		Extensions:        []string{".kt", ".go", ".ts", ".tsx"},
		IgnorePaths:       []string{"build/", ".next/", "out/", "node_modules/", ".gradle/", ".kotlin/", "generated/", "bin/"},
		ForbiddenSpinners: []string{"Circular" + "ProgressIndicator", "animate-" + "spin"},
		AgentsSource:      "AGENTS.md",
		OpenSpecRoot:      "openspec",
		OpenSpecContracts: "openspec/specs/contracts",
		OpenSpecFixtures:  "openspec/specs/contracts/fixtures",
	}
}

// LoadPolicy parses a clean subset YAML policy file without third-party dependencies.
func LoadPolicy(rootDir, policyPath string) (Policy, error) {
	if !filepath.IsAbs(policyPath) {
		policyPath = filepath.Join(rootDir, policyPath)
	}
	raw, err := os.ReadFile(policyPath)
	if err != nil {
		return Policy{}, fmt.Errorf("read policy %s: %w", policyPath, err)
	}

	p := Policy{
		MaxFileLines:      250,
		HardCeilingLines:  300,
		ViewModelMaxLines: 150,
		GoCmdMainMaxLines: 100,
		MaxFunctionLines:  40,
		FuncBaseline:      ".eng-gate-func-baseline.json",
		AgentsSource:      "AGENTS.md",
	}
	section := ""
	subKey := ""
	for _, rawLine := range strings.Split(string(raw), "\n") {
		line := strings.TrimRight(rawLine, "\r\n")
		trimmed := strings.TrimSpace(line)
		if trimmed == "" || strings.HasPrefix(trimmed, "#") {
			continue
		}
		indent := len(line) - len(strings.TrimLeft(line, " \t"))
		if indent == 0 {
			k, v := splitYAMLKV(trimmed)
			section, subKey = k, ""
			applyTopScalar(&p, k, v)
			continue
		}
		if strings.HasPrefix(trimmed, "- ") {
			val := unquoteYAML(strings.TrimSpace(strings.TrimPrefix(trimmed, "- ")))
			appendPolicyList(&p, section, subKey, val)
			continue
		}
		k, v := splitYAMLKV(trimmed)
		if v == "" {
			subKey = k
			continue
		}
		subKey = ""
		applyNestedScalar(&p, section, k, v)
	}
	if len(p.ScanRoots) == 0 {
		p.ScanRoots = []string{"."}
	}
	if len(p.Extensions) == 0 {
		p.Extensions = []string{".kt", ".go", ".ts", ".tsx"}
	}
	return p, nil
}

func splitYAMLKV(s string) (string, string) {
	idx := strings.Index(s, ":")
	if idx < 0 {
		return strings.TrimSpace(s), ""
	}
	k := strings.TrimSpace(s[:idx])
	v := strings.TrimSpace(s[idx+1:])
	if commentIdx := strings.Index(v, " #"); commentIdx >= 0 && !strings.HasPrefix(v, "\"") {
		v = strings.TrimSpace(v[:commentIdx])
	}
	return k, unquoteYAML(v)
}

func unquoteYAML(s string) string {
	s = strings.TrimSpace(s)
	if len(s) >= 2 && ((s[0] == '"' && s[len(s)-1] == '"') || (s[0] == '\'' && s[len(s)-1] == '\'')) {
		return s[1 : len(s)-1]
	}
	return s
}

func applyTopScalar(p *Policy, k, v string) {
	switch k {
	case "version":
		p.Version = v
	case "project":
		p.Project = v
	case "tier":
		p.Tier = v
	}
}

func applyNestedScalar(p *Policy, section, k, v string) {
	switch section {
	case "budgets":
		if k == "func_baseline" && v != "" {
			p.FuncBaseline = v
			return
		}
		n, err := strconv.Atoi(v)
		if err != nil {
			return
		}
		switch k {
		case "max_file_lines":
			p.MaxFileLines = n
		case "hard_ceiling_lines":
			p.HardCeilingLines = n
		case "viewmodel_max_lines":
			p.ViewModelMaxLines = n
		case "go_cmd_main_max_lines":
			p.GoCmdMainMaxLines = n
		case "max_function_lines":
			p.MaxFunctionLines = n
		}
	case "agents_sync":
		if k == "source" && v != "" {
			p.AgentsSource = v
		}
	case "openspec":
		switch k {
		case "enabled":
			p.OpenSpecEnabled = v == "true"
		case "root":
			p.OpenSpecRoot = v
		case "contracts_dir":
			p.OpenSpecContracts = v
		case "fixtures_dir":
			p.OpenSpecFixtures = v
		}
	}
}

func appendPolicyList(p *Policy, section, subKey, val string) {
	switch section {
	case "scan_roots":
		p.ScanRoots = append(p.ScanRoots, val)
	case "extensions":
		p.Extensions = append(p.Extensions, val)
	case "ignore_paths":
		p.IgnorePaths = append(p.IgnorePaths, val)
	case "forbidden_literals":
		p.ForbiddenLiterals = append(p.ForbiddenLiterals, strings.ToLower(val))
	case "forbidden_spinners":
		p.ForbiddenSpinners = append(p.ForbiddenSpinners, val)
	case "agents_sync":
		if subKey == "targets" {
			p.AgentsTargets = append(p.AgentsTargets, val)
		}
	}
}
