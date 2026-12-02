package main

import (
	"flag"
	"fmt"
	"os"

	"github.com/dirzaaulia/footballclips/core-go/internal/enggate"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: eng-gate <check|sync-agents|verify-openspec> [flags]")
		os.Exit(2)
	}
	cmd := os.Args[1]
	switch cmd {
	case "check":
		runCheck(os.Args[2:])
	case "sync-agents":
		runSyncAgents(os.Args[2:])
	case "verify-openspec":
		runVerifyOpenSpec(os.Args[2:])
	case "update-baseline":
		runUpdateBaseline(os.Args[2:])
	default:
		fmt.Fprintf(os.Stderr, "unknown subcommand %q\n", cmd)
		os.Exit(2)
	}
}

func runCheck(args []string) {
	fs := flag.NewFlagSet("check", flag.ExitOnError)
	root := fs.String("root", ".", "Repository root directory")
	policy := fs.String("policy", "policy.yaml", "Path to policy.yaml")
	format := fs.String("format", "text", "Output format: text|json|sarif")
	_ = fs.Parse(args)

	report, err := enggate.RunChecks(*root, *policy)
	if err != nil {
		fmt.Fprintf(os.Stderr, "eng-gate check error: %v\n", err)
		os.Exit(2)
	}
	rendered, fmtErr := enggate.FormatReport(report, *format)
	if fmtErr != nil {
		fmt.Fprintf(os.Stderr, "format error: %v\n", fmtErr)
		os.Exit(2)
	}
	fmt.Print(rendered)
	if !report.Passed() {
		os.Exit(1)
	}
}

func runSyncAgents(args []string) {
	fs := flag.NewFlagSet("sync-agents", flag.ExitOnError)
	root := fs.String("root", ".", "Repository root directory")
	policy := fs.String("policy", "policy.yaml", "Path to policy.yaml")
	checkOnly := fs.Bool("check", false, "Fail if targets differ instead of overwriting")
	_ = fs.Parse(args)

	changed, err := enggate.SyncAgents(*root, *policy, *checkOnly)
	if err != nil {
		fmt.Fprintf(os.Stderr, "sync-agents error: %v\n", err)
		os.Exit(2)
	}
	if *checkOnly && len(changed) > 0 {
		fmt.Fprintf(os.Stderr, "agent mirrors out of sync: %v\n", changed)
		os.Exit(1)
	}
	fmt.Printf("sync-agents completed (%d file(s) updated)\n", len(changed))
}

func runVerifyOpenSpec(args []string) {
	fs := flag.NewFlagSet("verify-openspec", flag.ExitOnError)
	root := fs.String("root", ".", "Repository root directory")
	policy := fs.String("policy", "policy.yaml", "Path to policy.yaml")
	_ = fs.Parse(args)

	p, err := enggate.LoadPolicy(*root, *policy)
	if err != nil {
		fmt.Fprintf(os.Stderr, "verify-openspec error: %v\n", err)
		os.Exit(2)
	}
	violations := enggate.VerifyOpenSpec(*root, p)
	if len(violations) > 0 {
		for _, v := range violations {
			fmt.Fprintf(os.Stderr, "[%s] %s - %s\n", v.RuleID, v.File, v.Message)
		}
		os.Exit(1)
	}
	fmt.Println("verify-openspec passed")
}
