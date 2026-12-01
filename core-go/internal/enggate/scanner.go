package enggate

import (
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// Violation represents a deterministic engineering gate failure.
type Violation struct {
	RuleID   string `json:"rule_id"`
	Severity string `json:"severity"`
	File     string `json:"file"`
	Line     int    `json:"line"`
	Message  string `json:"message"`
}

// Report captures all violations detected in a check invocation.
type Report struct {
	Project      string      `json:"project"`
	FilesScanned int         `json:"files_scanned"`
	Violations   []Violation `json:"violations"`
}

// Passed reports true when no error-level violations exist.
func (r Report) Passed() bool {
	return len(r.Violations) == 0
}

var (
	wildcardImportRe = regexp.MustCompile(`^\s*import\s+(?:\*\s+as\s+|.*\.\*$)`)
	goCmdMainRe      = regexp.MustCompile(`(^|/)cmd/[^/]+/main\.go$`)
)

func collectSourceFiles(rootDir string, p Policy) ([]string, error) {
	extSet := make(map[string]bool, len(p.Extensions))
	for _, ext := range p.Extensions {
		extSet[ext] = true
	}

	seen := make(map[string]bool)
	var files []string
	for _, relRoot := range p.ScanRoots {
		absRoot := filepath.Join(rootDir, relRoot)
		if _, err := os.Stat(absRoot); os.IsNotExist(err) {
			continue
		}
		err := filepath.WalkDir(absRoot, func(path string, d fs.DirEntry, walkErr error) error {
			if walkErr != nil {
				return walkErr
			}
			rel, relErr := filepath.Rel(rootDir, path)
			if relErr != nil {
				return relErr
			}
			norm := filepath.ToSlash(rel)
			if d.IsDir() {
				if isIgnoredPath(norm+"/", p.IgnorePaths) {
					return fs.SkipDir
				}
				return nil
			}
			if isIgnoredPath(norm, p.IgnorePaths) || !extSet[filepath.Ext(d.Name())] {
				return nil
			}
			if !seen[norm] {
				seen[norm] = true
				files = append(files, norm)
			}
			return nil
		})
		if err != nil {
			return nil, err
		}
	}
	return files, nil
}

func isIgnoredPath(norm string, ignorePaths []string) bool {
	if strings.HasPrefix(norm, ".git/") || norm == ".git/" {
		return true
	}
	for _, ig := range ignorePaths {
		if strings.Contains(norm, ig) {
			return true
		}
	}
	return false
}

func isTestSource(norm string) bool {
	return strings.HasSuffix(norm, "_test.go") ||
		strings.Contains(norm, "/__tests__/") ||
		strings.Contains(norm, "/androidHostTest/") ||
		strings.Contains(norm, "/commonTest/") ||
		strings.Contains(norm, "/androidTest/") ||
		strings.HasSuffix(norm, "Test.kt")
}

func containsEmojiRune(s string) bool {
	for _, r := range s {
		if (r >= 0x1F1E0 && r <= 0x1FAFF) || (r >= 0x2600 && r <= 0x27BF) {
			return true
		}
	}
	return false
}
