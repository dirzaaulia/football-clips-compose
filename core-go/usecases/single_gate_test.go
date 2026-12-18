package usecases

import (
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// writeCalls are the repository methods that link a video to a match.
var writeCalls = []string{".UpdateMatchHighlight(", ".UpdateMatchBackupHighlight(", ".ReplaceMatchBackupHighlight("}

// gatedElsewhere lists files that only persist a candidate already chosen by gateViolation in selectPrimary.
var gatedElsewhere = map[string]bool{"find_highlight.go": true}

func goFiles(t *testing.T, root string) map[string]string {
	t.Helper()
	files := map[string]string{}
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return err
		}
		body, readErr := os.ReadFile(path)
		if readErr != nil {
			return readErr
		}
		files[filepath.ToSlash(path)] = string(body)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	return files
}

func callsWrite(src string) bool {
	for _, c := range writeCalls {
		if strings.Contains(src, c) {
			return true
		}
	}
	return false
}

// Every path that links a video (API, RSS, catalog, audit, resync) must go through the shared gate.
func TestLinkingCodeUsesTheSharedGate(t *testing.T) {
	for path, src := range goFiles(t, "../usecases") {
		name := filepath.Base(path)
		if callsWrite(src) && !strings.Contains(src, "gateViolation(") && !gatedElsewhere[name] {
			t.Errorf("%s links videos without calling gateViolation", path)
		}
	}
	for _, dir := range []string{"../cmd", "../internal"} {
		for path, src := range goFiles(t, dir) {
			if callsWrite(src) {
				t.Errorf("%s links videos directly; it must go through usecases", path)
			}
		}
	}
}
