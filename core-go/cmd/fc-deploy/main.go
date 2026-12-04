package main

import (
	"flag"
	"fmt"
	"strconv"
)

func main() {
	var isProd, isInternal, isForce, isPrompt, isSilent, isHotfix, dryRun, skipBuild bool
	var explicitTrack string
	var explicitPriority int

	flag.BoolVar(&isProd, "production", false, "Deploy to Google Play Production track")
	flag.BoolVar(&isInternal, "internal", false, "Deploy to Google Play Internal Testing track")
	flag.StringVar(&explicitTrack, "track", "", "Target track (internal, alpha, beta, production)")
	flag.BoolVar(&isForce, "force", false, "Immediate force update (Priority 5)")
	flag.BoolVar(&isPrompt, "prompt", false, "Flexible update prompt (Priority 2)")
	flag.BoolVar(&isSilent, "silent", false, "Silent release (Priority 0)")
	flag.BoolVar(&isHotfix, "hotfix", false, "Increment VERSION_PATCH for an isolated hotfix release")
	flag.IntVar(&explicitPriority, "priority", -1, "Explicit update priority (0-5)")
	flag.BoolVar(&dryRun, "dry-run", false, "Validate without pushing git or publishing")
	flag.BoolVar(&skipBuild, "skip-build", false, "Skip local pre-flight compile check")
	flag.Parse()

	cfg := resolveConfig(isProd, isInternal, explicitTrack, isForce, isPrompt, isSilent, isHotfix, explicitPriority, dryRun, skipBuild)
	rootDir := findRepoRoot()

	props, propPath := readVersionProperties(rootDir)
	if cfg.hotfix {
		patchNum, _ := strconv.Atoi(props["VERSION_PATCH"])
		props["VERSION_PATCH"] = strconv.Itoa(patchNum + 1)
	}
	currBuild := resolveMaxBuildNumber(rootDir, props["VERSION_BUILD"])
	targetBuild := currBuild
	if !cfg.dryRun {
		targetBuild = currBuild + 1
	}

	versionName := fmt.Sprintf("%s.%s.%s (%d)", props["VERSION_MAJOR"], props["VERSION_MINOR"], props["VERSION_PATCH"], targetBuild)
	if cfg.track != "production" {
		versionName = fmt.Sprintf("%s.%s.%s-%s.%d", props["VERSION_MAJOR"], props["VERSION_MINOR"], props["VERSION_PATCH"], cfg.track, targetBuild)
	}

	printBanner(cfg, versionName, targetBuild)
	if !cfg.skipBuild {
		runPreflight(rootDir)
	}
	if cfg.dryRun {
		fmt.Println("\n[OK] Dry run completed successfully. No changes dispatched.")
		return
	}

	writeVersionProperties(propPath, props, targetBuild)
	commitAndTag(rootDir, targetBuild, versionName, cfg)
	publishGPP(rootDir, cfg)
}
