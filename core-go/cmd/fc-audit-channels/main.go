// fc-audit-channels is a read-only audit of every whitelisted YouTube channel (clubs, competitions, broadcasters).
package main

import (
	"context"
	"flag"
	"fmt"
	"log/slog"
	"os"
)

func main() {
	out := flag.String("out", "", "Write the markdown report to this file (default stdout)")
	base := flag.String("rest", "https://edge.fc.dirzaaulia.com", "PostgREST base URL (public read)")
	budget := flag.Int("quota-budget", 1200, "Stop probing when this many YouTube quota units were spent")
	flag.Parse()
	if err := run(*base, *out, *budget); err != nil {
		slog.Error("fc-audit-channels", slog.String("err", err.Error()))
		os.Exit(1)
	}
}

func run(base, out string, budget int) error {
	key := os.Getenv("YOUTUBE_API_KEY")
	if key == "" {
		return fmt.Errorf("YOUTUBE_API_KEY is required")
	}
	ctx := context.Background()
	refs, err := loadWhitelist(ctx, base)
	if err != nil {
		return err
	}
	yt := newYT(key, budget)
	results := auditChannels(ctx, yt, refs)
	report := renderReport(results, yt.used)
	if out == "" {
		fmt.Print(report)
		return nil
	}
	if err := os.WriteFile(out, []byte(report), 0o644); err != nil {
		return fmt.Errorf("write report: %w", err)
	}
	return nil
}
