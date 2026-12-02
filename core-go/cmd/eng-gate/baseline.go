package main

import (
	"flag"
	"fmt"
	"os"

	"github.com/dirzaaulia/footballclips/core-go/internal/enggate"
)

func runUpdateBaseline(args []string) {
	fs := flag.NewFlagSet("update-baseline", flag.ExitOnError)
	root := fs.String("root", ".", "Repository root directory")
	policy := fs.String("policy", "policy.yaml", "Path to policy.yaml")
	_ = fs.Parse(args)

	p, err := enggate.LoadPolicy(*root, *policy)
	if err != nil {
		fmt.Fprintf(os.Stderr, "update-baseline error: %v\n", err)
		os.Exit(2)
	}
	entries, collectErr := enggate.CollectOverLimitFunctions(*root, p)
	if collectErr != nil {
		fmt.Fprintf(os.Stderr, "collect functions error: %v\n", collectErr)
		os.Exit(2)
	}
	if saveErr := enggate.SaveFuncBaseline(*root, p.FuncBaseline, p.MaxFunctionLines, entries); saveErr != nil {
		fmt.Fprintf(os.Stderr, "save baseline error: %v\n", saveErr)
		os.Exit(2)
	}
	fmt.Printf("updated %s (%d grandfathered function(s) > %d lines)\n", p.FuncBaseline, len(entries), p.MaxFunctionLines)
}
