package main

import (
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// renderReport builds the dated verification report committed as docs/HIGHLIGHT_VERIFICATION.md.
func renderReport(a domain.HighlightAudit, whitelist, units int, at time.Time) string {
	var b strings.Builder
	status := "PASS"
	if len(a.Violations) > 0 {
		status = "FAIL"
	}
	fmt.Fprintf(&b, "# Highlight Verification Report\n\nLast run: **%s** (UTC)  \nResult: **%s**  \n", at.Format("2006-01-02 15:04"), status)
	fmt.Fprintf(&b, "Scope: active season, finished matches. Whitelisted channels: %d. YouTube quota used: %d units.\n\n", whitelist, units)
	fmt.Fprintf(&b, "| Metric | Value |\n|---|---|\n| Matches with a linked highlight | %d |\n| Finished matches past grace without highlight | %d |\n", a.Checked, a.Missing)
	fmt.Fprintf(&b, "| Never swept by the pipeline | %d |\n| Linked matches reaching >=99%% of countries | %.1f%% |\n| Criteria violations | %d |\n\n", a.NeverSwept, a.LinkedReachPct(), len(a.Violations))
	b.WriteString("Criteria checked per video: whitelisted official channel, published after kickoff+30m, duration 45..2400s, football title, team names match, primary differs from backup, highlight_videos consistent with linked columns.\n\n")
	renderComps(&b, a)
	renderViolations(&b, a)
	b.WriteString("\nRe-run: `cd core-go && go run ./cmd/fc-verify-highlights` (needs DATABASE_URL and YOUTUBE_API_KEY). The daemon runs the same checks daily as `[DAILY_AUDIT]`.\n")
	return b.String()
}

func renderComps(b *strings.Builder, a domain.HighlightAudit) {
	codes := make([]string, 0, len(a.ByComp))
	for c := range a.ByComp {
		codes = append(codes, c)
	}
	sort.Strings(codes)
	b.WriteString("| Competition | Finished | Linked | >=99% countries |\n|---|---|---|---|\n")
	for _, c := range codes {
		v := a.ByComp[c]
		fmt.Fprintf(b, "| %s | %d | %d | %d |\n", c, v.Finished, v.Linked, v.Reach99)
	}
}

func renderViolations(b *strings.Builder, a domain.HighlightAudit) {
	if len(a.Violations) == 0 {
		b.WriteString("\nNo violations.\n")
		return
	}
	b.WriteString("\n## Violations\n\n| Match | Competition | Rule | Video | Detail |\n|---|---|---|---|---|\n")
	for _, v := range a.Violations {
		fmt.Fprintf(b, "| %d | %s | %s | %s | %s |\n", v.MatchID, v.CompetitionID, v.Violation.Rule, v.Violation.VideoID, v.Violation.Detail)
	}
}
