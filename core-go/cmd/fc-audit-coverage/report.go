package main

import (
	"fmt"
	"os"
	"sort"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type compStats struct {
	ID         string
	Finished   int
	Linked     int
	Reach99    int
	PairReach  int
	Embeddable int
	SumPct     float64
	Reasons    map[string]int
}

func hasVideo(m domain.Match) bool {
	return m.HighlightVideoID != nil && *m.HighlightVideoID != ""
}

func aggregate(rows []coverageRow) []*compStats {
	byComp := map[string]*compStats{}
	for _, r := range rows {
		s := byComp[r.Match.CompetitionID]
		if s == nil {
			s = &compStats{ID: r.Match.CompetitionID, Reasons: map[string]int{}}
			byComp[r.Match.CompetitionID] = s
		}
		s.Finished++
		if !hasVideo(r.Match) {
			s.Reasons[r.Reason]++
			continue
		}
		s.Linked++
		pct := domain.SetCoveragePct(r.Match)
		s.SumPct += pct
		if pct >= 99.0 {
			s.Reach99++
		}
		if domain.CombinedWatchabilityPct(r.Match.RegionInfo, r.Match.BackupRegionInfo) >= 99.0 {
			s.PairReach++
		}
		if reg := r.Match.RegionInfo; reg != nil && reg.Embeddable != nil && *reg.Embeddable {
			s.Embeddable++
		}
	}
	out := make([]*compStats, 0, len(byComp))
	for _, s := range byComp {
		out = append(out, s)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Finished > out[j].Finished })
	return out
}

func renderReport(season int, stats []*compStats) string {
	var b strings.Builder
	fmt.Fprintf(&b, "# Highlight Coverage Matrix (season %d)\n\nGenerated %s. Coverage = union of every linked video (primary, backup, alternates) over 249 countries. Pair = primary + backup only.\n\n",
		season, time.Now().UTC().Format(time.RFC3339))
	b.WriteString("| Competition | Finished | Linked | >=99% set | >=99% pair | Embeddable | Mean % | Missing (reason: count) |\n|---|---|---|---|---|---|---|---|\n")
	for _, s := range stats {
		mean := 0.0
		if s.Linked > 0 {
			mean = s.SumPct / float64(s.Linked)
		}
		fmt.Fprintf(&b, "| %s | %d | %d | %d | %d | %d | %.1f | %s |\n", s.ID, s.Finished, s.Linked, s.Reach99, s.PairReach, s.Embeddable, mean, formatReasons(s.Reasons))
	}
	return b.String()
}

func formatReasons(m map[string]int) string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s: %d", k, m[k]))
	}
	return strings.Join(parts, ", ")
}

// matchViolations lists every broken criterion of a linked match (structure + per-video rules).
func matchViolations(m domain.Match) []domain.Violation {
	out := domain.CheckMatchLinks(m)
	for _, v := range m.HighlightVideos {
		tier := 0
		if v.YouTubeRegionInfo != nil {
			tier = v.YouTubeRegionInfo.Tier
		}
		lv := domain.LinkedVideo{VideoID: v.VideoID, Role: v.Role, Title: v.Title, Official: true, Tier: tier} // channel ownership is verified by the daemon DAILY_AUDIT (videos.list)
		out = append(out, domain.CheckLinkedVideo(m, lv)...)
	}
	return out
}

// countViolations counts linked matches that break the shared criteria and prints each violation to stderr.
func countViolations(rows []coverageRow) int {
	n := 0
	for _, r := range rows {
		if !hasVideo(r.Match) {
			continue
		}
		vs := matchViolations(r.Match)
		if len(vs) == 0 {
			continue
		}
		n++
		for _, v := range vs {
			fmt.Fprintf(os.Stderr, "VIOLATION match=%d comp=%s %s\n", r.Match.ID, r.Match.CompetitionID, v)
		}
	}
	return n
}
