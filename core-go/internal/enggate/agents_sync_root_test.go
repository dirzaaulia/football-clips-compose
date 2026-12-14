package enggate

import (
	"path/filepath"
	"testing"
)

func TestResolveInRoot(t *testing.T) {
	root := t.TempDir()
	if got, err := resolveInRoot(root, "docs/CLAUDE.md"); err != nil || got != filepath.Join(root, "docs", "CLAUDE.md") {
		t.Fatalf("inside path: got %q, %v", got, err)
	}
	for _, bad := range []string{"../escape.md", "docs/../../escape.md"} {
		if _, err := resolveInRoot(root, bad); err == nil {
			t.Errorf("resolveInRoot(%q) should be rejected", bad)
		}
	}
}
