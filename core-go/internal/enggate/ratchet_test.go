package enggate

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func buildNLineBody(n int, stmt string) string {
	var b strings.Builder
	for i := 0; i < n; i++ {
		b.WriteString("\t")
		b.WriteString(stmt)
		b.WriteString("\n")
	}
	return b.String()
}

func TestCheckFuncRatchetGoAST(t *testing.T) {
	body45 := buildNLineBody(43, "_ = 1")
	goSrc := "package sample\n\nfunc Oversized() {\n" + body45 + "}\n"

	metrics, err := ScanFunctions("sample.go", goSrc)
	if err != nil {
		t.Fatalf("ScanFunctions failed: %v", err)
	}
	if len(metrics) != 1 || metrics[0].Lines != 45 {
		t.Fatalf("expected 1 function of 45 lines, got %+v", metrics)
	}

	if vs := CheckFuncRatchet("sample.go", goSrc, 40, map[string]int{}); len(vs) != 1 || vs[0].RuleID != "ENG008" {
		t.Fatalf("expected ENG008 without baseline, got %+v", vs)
	}

	base := map[string]int{"sample.go::Oversized": 45}
	if vs := CheckFuncRatchet("sample.go", goSrc, 40, base); len(vs) != 0 {
		t.Fatalf("expected zero violations at exact baseline, got %+v", vs)
	}

	grown := "package sample\n\nfunc Oversized() {\n" + buildNLineBody(45, "_ = 1") + "}\n"
	if vs := CheckFuncRatchet("sample.go", grown, 40, base); len(vs) != 1 || vs[0].RuleID != "ENG008" {
		t.Fatalf("expected ENG008 when growing past ratchet, got %+v", vs)
	}
}

func TestScanKotlinAndTSMasking(t *testing.T) {
	kt := "package ui\n\n@Composable\nfun Widget(\n    onTap: () -> Unit = {},\n) {\n" +
		"    val msg = \"${\"a\"}\"\n" +
		buildNLineBody(38, "val x = 1") +
		"}\n"
	ktMetrics, err := ScanFunctions("Widget.kt", kt)
	if err != nil {
		t.Fatalf("ScanFunctions kt failed: %v", err)
	}
	if len(ktMetrics) != 1 || ktMetrics[0].Name != "Widget" || ktMetrics[0].Lines != 43 {
		t.Fatalf("unexpected kt metrics: %+v", ktMetrics)
	}

	ts := "export const Card = (id: string) => {\n" +
		"  const re = /[{}]/;\n" +
		buildNLineBody(39, "const y = id;") +
		"};\n"
	tsMetrics, err := ScanFunctions("Card.tsx", ts)
	if err != nil {
		t.Fatalf("ScanFunctions tsx failed: %v", err)
	}
	if len(tsMetrics) != 1 || tsMetrics[0].Name != "Card" || tsMetrics[0].Lines != 42 {
		t.Fatalf("unexpected ts metrics: %+v", tsMetrics)
	}
}

func TestVerifyWorkflowActionPins(t *testing.T) {
	dir := t.TempDir()
	wfDir := filepath.Join(dir, ".github", "workflows")
	if err := os.MkdirAll(wfDir, 0o755); err != nil {
		t.Fatal(err)
	}
	good := "steps:\n  - uses: actions/checkout@de0fac2e4500dabe0009e67214ff5f5447ce83dd # v6\n  - uses: ./local\n"
	if err := os.WriteFile(filepath.Join(wfDir, "good.yml"), []byte(good), 0o644); err != nil {
		t.Fatal(err)
	}
	if vs := VerifyWorkflowActionPins(dir); len(vs) != 0 {
		t.Fatalf("expected valid pins, got %+v", vs)
	}

	bad := "steps:\n  - uses: actions/checkout@v4\n"
	if err := os.WriteFile(filepath.Join(wfDir, "bad.yml"), []byte(bad), 0o644); err != nil {
		t.Fatal(err)
	}
	vs := VerifyWorkflowActionPins(dir)
	if len(vs) != 1 || vs[0].RuleID != "ENG009" {
		t.Fatalf("expected ENG009 violation, got %+v", vs)
	}
}

func TestInspectSecurityRules(t *testing.T) {
	pemLine := "const key = \"" + "-----BEGIN " + "PRIVATE KEY-----\""
	awsLine := "const aws = \"" + "AKIA" + "IOSFODNN7EXAMPLE\""
	adLine := "val id = raw" + ".if" + "Blank { " + "AdConfiguration." + "TEST_BANNER }"

	vs := inspectSecurityRules("Ads.kt", []string{pemLine, awsLine, adLine})
	if len(vs) != 3 {
		t.Fatalf("expected 3 ENG010 violations, got %+v", vs)
	}
	for _, v := range vs {
		if v.RuleID != "ENG010" {
			t.Fatalf("expected ENG010, got %s", v.RuleID)
		}
	}
}

func TestVerifyRuntimeConfigsRejectsMockGoogleServices(t *testing.T) {
	dir := t.TempDir()
	gsDir := filepath.Join(dir, "androidApp")
	if err := os.MkdirAll(gsDir, 0o755); err != nil {
		t.Fatal(err)
	}
	mock := `{"project_info":{"project_id":"footballclips-mock","project_number":"1234567890"}}`
	if err := os.WriteFile(filepath.Join(gsDir, "google-services.json"), []byte(mock), 0o644); err != nil {
		t.Fatal(err)
	}
	vs := VerifyRuntimeConfigs(dir)
	if len(vs) != 1 || vs[0].RuleID != "ENG010" {
		t.Fatalf("expected ENG010 violation for mock google-services.json, got %+v", vs)
	}
}
