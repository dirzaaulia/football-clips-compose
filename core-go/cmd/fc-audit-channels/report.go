package main

import (
	"fmt"
	"sort"
	"strings"
	"time"
)

type levelStat struct {
	Channels, Dead, Stale, Probed int
	Embed, Cover                  float64
}

func renderReport(results []*chResult, quota int) string {
	var b strings.Builder
	fmt.Fprintf(&b, "# Whitelist Channel Audit\n\nGenerated %s, YouTube quota used: %d units. Probe = newest 6 uploads per channel (highlight-like titles preferred).\n\n",
		time.Now().UTC().Format(time.RFC3339), quota)
	stats := map[string]*levelStat{}
	for _, r := range results {
		for _, lv := range uniqueLevels(r) {
			s := stats[lv]
			if s == nil {
				s = &levelStat{}
				stats[lv] = s
			}
			s.add(r)
		}
	}
	b.WriteString("| Level | Channels | Dead/invalid | Stale 90d | Embeddable % | Mean country coverage % |\n|---|---|---|---|---|---|\n")
	for _, lv := range []string{"competition", "competition-backup", "club", "broadcaster"} {
		if s := stats[lv]; s != nil {
			fmt.Fprintf(&b, "| %s | %d | %d | %d | %.0f | %.0f |\n", lv, s.Channels, s.Dead, s.Stale, avg(s.Embed, s.Probed), avg(s.Cover, s.Probed))
		}
	}
	renderFlagged(&b, results)
	return b.String()
}

func (s *levelStat) add(r *chResult) {
	s.Channels++
	for _, f := range r.Flags {
		switch {
		case strings.HasPrefix(f, "DEAD"):
			s.Dead++
		case strings.HasPrefix(f, "STALE"):
			s.Stale++
		}
	}
	if r.Probed > 0 {
		s.Probed++
		s.Embed += r.EmbedPct
		s.Cover += r.Coverage
	}
}

func avg(sum float64, n int) float64 {
	if n == 0 {
		return 0
	}
	return sum / float64(n)
}

func uniqueLevels(r *chResult) []string {
	seen := map[string]bool{}
	var out []string
	for _, ref := range r.Refs {
		if !seen[ref.Level] {
			seen[ref.Level] = true
			out = append(out, ref.Level)
		}
	}
	return out
}

func renderFlagged(b *strings.Builder, results []*chResult) {
	flagged := make([]*chResult, 0)
	for _, r := range results {
		if len(r.Flags) > 0 {
			flagged = append(flagged, r)
		}
	}
	sort.Slice(flagged, func(i, j int) bool { return flagged[i].Flags[0] < flagged[j].Flags[0] })
	fmt.Fprintf(b, "\n## Flagged channels (%d)\n\n| Channel id | Title | Used by | Flags | Embeddable %% | Coverage %% |\n|---|---|---|---|---|---|\n", len(flagged))
	for _, r := range flagged {
		title := "(not found)"
		if r.Info != nil {
			title = r.Info.Title
		}
		fmt.Fprintf(b, "| %s | %s | %s | %s | %.0f | %.0f |\n", r.ID, title, owners(r), strings.Join(r.Flags, "; "), r.EmbedPct, r.Coverage)
	}
}

func owners(r *chResult) string {
	var parts []string
	for i, ref := range r.Refs {
		if i >= 3 {
			parts = append(parts, fmt.Sprintf("+%d more", len(r.Refs)-3))
			break
		}
		parts = append(parts, ref.Level+":"+ref.Owner)
	}
	return strings.Join(parts, ", ")
}
