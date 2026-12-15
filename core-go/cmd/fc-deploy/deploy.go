package main

import (
	"bufio"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
)

type deployConfig struct {
	track     string
	priority  int
	hotfix    bool
	dryRun    bool
	skipBuild bool
}

func resolveConfig(isProd, isInternal bool, expTrack string, isForce, isPrompt, isSilent, isHotfix bool, expPriority int, dryRun, skipBuild bool) deployConfig {
	track := "internal"
	if isProd {
		track = "production"
	} else if isInternal {
		track = "internal"
	} else if expTrack != "" {
		track = expTrack
	} else if isForce || isPrompt || expPriority >= 0 {
		track = "production"
	}

	priority := 0
	if track == "production" {
		priority = 2
	}
	switch {
	case isForce:
		priority = 5
	case isPrompt:
		priority = 2
	case isSilent:
		priority = 0
	case expPriority >= 0:
		priority = expPriority
	}

	return deployConfig{track: track, priority: priority, hotfix: isHotfix, dryRun: dryRun, skipBuild: skipBuild}
}

func findRepoRoot() string {
	dir, _ := os.Getwd()
	for {
		if _, err := os.Stat(filepath.Join(dir, "version.properties")); err == nil {
			return dir
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}
	return "."
}

func readVersionProperties(rootDir string) (map[string]string, string) {
	propPath := filepath.Join(rootDir, "version.properties")
	props := map[string]string{"VERSION_MAJOR": "3", "VERSION_MINOR": "0", "VERSION_PATCH": "1", "VERSION_BUILD": "89832570"}
	file, err := os.Open(filepath.Clean(propPath))
	if err != nil {
		return props, propPath
	}
	defer func() { _ = file.Close() }()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line != "" && !strings.HasPrefix(line, "#") && strings.Contains(line, "=") {
			parts := strings.SplitN(line, "=", 2)
			props[strings.TrimSpace(parts[0])] = strings.TrimSpace(parts[1])
		}
	}
	return props, propPath
}

func writeVersionProperties(propPath string, props map[string]string, newBuild int) {
	content := fmt.Sprintf("# Auto-incremented by fc-deploy runner\nVERSION_BUILD=%d\nVERSION_MAJOR=%s\nVERSION_MINOR=%s\nVERSION_PATCH=%s\n",
		newBuild, props["VERSION_MAJOR"], props["VERSION_MINOR"], props["VERSION_PATCH"])
	_ = os.WriteFile(propPath, []byte(content), 0o600)
}

func gradleBinary() string {
	if runtime.GOOS == "windows" {
		return "gradlew.bat"
	}
	return "./gradlew"
}

func runPreflight(rootDir string) {
	fmt.Println("\n[CHECK] Running local pre-flight compile check...")
	cmd := exec.Command(filepath.Join(rootDir, gradleBinary()), ":androidApp:compileReleaseKotlin")
	cmd.Dir = rootDir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		fmt.Printf("[FAIL] Pre-flight check failed: %v\n", err)
		os.Exit(1)
	}
	fmt.Println("[OK] Pre-flight compilation passed!")
}

func resolveMaxBuildNumber(rootDir, localBuild string) int {
	maxBuild, _ := strconv.Atoi(strings.TrimSpace(localBuild))
	if out, err := exec.Command("git", "-C", rootDir, "tag", "-l", "v*").Output(); err == nil {
		for _, tag := range strings.Split(string(out), "\n") {
			parts := strings.Split(strings.TrimSpace(tag), "-")
			if n, err := strconv.Atoi(parts[len(parts)-1]); err == nil && n > maxBuild {
				maxBuild = n
			}
		}
	}
	if out, err := exec.Command("git", "-C", rootDir, "show", "origin/main:version.properties").Output(); err == nil {
		for _, line := range strings.Split(string(out), "\n") {
			if strings.HasPrefix(strings.TrimSpace(line), "VERSION_BUILD=") {
				val := strings.TrimPrefix(strings.TrimSpace(line), "VERSION_BUILD=")
				if n, err := strconv.Atoi(strings.TrimSpace(val)); err == nil && n > maxBuild {
					maxBuild = n
				}
			}
		}
	}
	return maxBuild
}

func currentGitBranch(rootDir string) string {
	out, err := exec.Command("git", "-C", rootDir, "rev-parse", "--abbrev-ref", "HEAD").Output()
	if err != nil {
		return "main"
	}
	branch := strings.TrimSpace(string(out))
	if branch == "" || branch == "HEAD" {
		return "main"
	}
	return branch
}

func commitAndTag(rootDir string, buildNum int, verName string, cfg deployConfig) {
	commitMsg := fmt.Sprintf("chore(release): bump VERSION_BUILD to %d [track: %s, priority: %d]", buildNum, cfg.track, cfg.priority)
	tagName := fmt.Sprintf("v%s-%d", strings.Split(verName, " ")[0], buildNum)
	branch := currentGitBranch(rootDir)

	execCmd(rootDir, "git", "add", "version.properties")
	execCmd(rootDir, "git", "commit", "-m", commitMsg)
	execCmd(rootDir, "git", "tag", "-a", tagName, "-m", fmt.Sprintf("Release %s", verName))
	execCmd(rootDir, "git", "push", "origin", branch)
	execCmd(rootDir, "git", "push", "origin", tagName)
}

func publishGPP(rootDir string, cfg deployConfig) {
	trackArg := fmt.Sprintf("-Ptrack=%s", cfg.track)
	priArg := fmt.Sprintf("-PupdatePriority=%d", cfg.priority)
	fmt.Printf("\n[DEPLOY] Publishing Release Bundle to Google Play (%s) via GPP...\n", strings.ToUpper(cfg.track))

	cmd := exec.Command(filepath.Join(rootDir, gradleBinary()), ":androidApp:publishReleaseBundle", trackArg, priArg)
	cmd.Dir = rootDir
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		fmt.Printf("[FAIL] GPP deployment failed: %v\n", err)
		os.Exit(1)
	}
	fmt.Println("\n[OK] Google Play deployment completed successfully via GPP!")
}

func execCmd(rootDir, name string, args ...string) {
	cmd := exec.Command(name, args...)
	cmd.Dir = rootDir
	_ = cmd.Run()
}

func printBanner(cfg deployConfig, verName string, buildNum int) {
	fmt.Println("==================================================")
	fmt.Println("FootballClips Native Go Release Deployment")
	fmt.Println("==================================================")
	fmt.Printf("Target Track:    %s\n", strings.ToUpper(cfg.track))
	fmt.Printf("Version Name:    %s\n", verName)
	fmt.Printf("Version Code:    %d\n", buildNum)
	fmt.Printf("Update Priority: Level %d\n", cfg.priority)
	fmt.Printf("Dry Run Mode:    %t\n", cfg.dryRun)
	fmt.Println("==================================================")
}
