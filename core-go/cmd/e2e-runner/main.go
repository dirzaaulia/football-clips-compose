package main

import (
	"flag"
	"os"
	"path/filepath"
)

func main() {
	allFlag := flag.Bool("all", false, "Run all suites")
	gateFlag := flag.Bool("gate", false, "Run eng-gate policy checks")
	goFlag := flag.Bool("go", false, "Run Go test suite")
	webFlag := flag.Bool("web", false, "Run Next.js web lint/test/build suite")
	androidFlag := flag.Bool("android", false, "Run Android CMP test suite")
	offlineFlag := flag.Bool("offline", false, "Pass --offline to Gradle")
	flag.Parse()

	runAll := *allFlag || (!*gateFlag && !*goFlag && !*webFlag && !*androidFlag)
	rootDir := resolveRepoRoot()
	goBin := resolveGoBin()

	var results []suiteResult

	if runAll || *gateFlag {
		results = append(results, runStep(
			"Engineering Gate Policy & OpenSpec Check",
			filepath.Join(rootDir, "core-go"),
			goBin, "run", "./cmd/eng-gate", "check", "--root", rootDir,
		))
	}

	if runAll || *goFlag {
		results = append(results, runStep(
			"Golang 1.23+ Core Domain & Parity Suite (go test -race)",
			filepath.Join(rootDir, "core-go"),
			goBin, "test", "-race", "-count=1", "./...",
		))
	}

	if runAll || *webFlag {
		npmCmd := resolveNpmCmd()
		results = append(results, runStep(
			"Next.js 16 Web Lint + Vitest Suite",
			filepath.Join(rootDir, "web"),
			npmCmd, "run", "test",
		))
	}

	if runAll || *androidFlag {
		args := []string{":composeApp:testAndroidHostTest", "checkLineBudget"}
		if *offlineFlag {
			args = append([]string{"--offline"}, args...)
		}
		results = append(results, runStep(
			"Android CMP Host Suite & Device Matrix",
			rootDir,
			filepath.Join(rootDir, resolveGradleCmd()), args...,
		))
	}

	if !writeReport(rootDir, results) {
		os.Exit(1)
	}
}
