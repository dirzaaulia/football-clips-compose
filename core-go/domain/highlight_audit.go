package domain

import (
	"sort"
	"time"
)

// VideoFact is the authoritative YouTube metadata of a linked video (from videos.list).
type VideoFact struct {
	ID              string
	ChannelID       string
	ChannelTitle    string
	Title           string
	PublishedAt     *time.Time
	DurationSeconds int
}

// AuditViolation ties a broken criterion to a match.
type AuditViolation struct {
	MatchID       int64
	CompetitionID string
	Violation     Violation
}

// CompAudit is the per-competition coverage tally of a daily audit.
type CompAudit struct {
	Finished int
	Linked   int
	Reach99  int
}

// HighlightAudit is the outcome of one DAILY_AUDIT run over the active season.
type HighlightAudit struct {
	Checked    int
	Violations []AuditViolation
	ByRule     map[string]int
	ByComp     map[string]*CompAudit
	Missing    int
	NeverSwept int
}

// AuditInput bundles what the pure audit needs; IsOfficial resolves a channel id against the whitelist.
type AuditInput struct {
	Verdicts map[string]VideoVerdict // stored video verdicts by video id
	Matches    []Match
	Facts      map[string]VideoFact
	IsOfficial func(channelID string) (tier int, ok bool)
}

// BuildHighlightAudit judges every linked match against the shared criteria (CheckMatchLinks + CheckLinkedVideo).
func BuildHighlightAudit(in AuditInput) HighlightAudit {
	out := HighlightAudit{ByRule: map[string]int{}, ByComp: map[string]*CompAudit{}}
	for _, m := range in.Matches {
		c := out.ByComp[m.CompetitionID]
		if c == nil {
			c = &CompAudit{}
			out.ByComp[m.CompetitionID] = c
		}
		c.Finished++
		if m.HighlightVideoID == nil || *m.HighlightVideoID == "" {
			out.Missing++
			continue
		}
		out.Checked++
		c.Linked++
		if CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo) >= 99.0 {
			c.Reach99++
		}
		for _, v := range auditMatch(m, in) {
			out.ByRule[v.Rule]++
			out.Violations = append(out.Violations, AuditViolation{MatchID: m.ID, CompetitionID: m.CompetitionID, Violation: v})
		}
	}
	return out
}

func auditMatch(m Match, in AuditInput) []Violation {
	vs := CheckMatchLinks(m)
	for role, id := range map[string]*string{"PRIMARY": m.HighlightVideoID, "BACKUP": m.BackupHighlightVideoID} {
		if id == nil || *id == "" {
			continue
		}
		f, known := in.Facts[*id]
		if !known {
			continue // dead/removed videos are handled by the dead-video healer
		}
		tier, ok := in.IsOfficial(f.ChannelID)
		vs = append(vs, CheckLinkedVideo(m, LinkedVideo{
			VideoID: *id, Role: role, Title: f.Title, Official: ok && tier > 0,
			PublishedAt: f.PublishedAt, DurationSeconds: f.DurationSeconds, Tier: tier,
			ChannelHandle: f.ChannelTitle, HasKeyword: HasHighlightKeyword(f.Title),
			Verdict: in.Verdicts[*id].FinalKind(m),
		})...)
	}
	return vs
}

// LinkedReachPct returns the share of linked matches whose pair reaches >= 99% of countries.
func (a HighlightAudit) LinkedReachPct() float64 {
	linked, reach := 0, 0
	for _, c := range a.ByComp {
		linked += c.Linked
		reach += c.Reach99
	}
	if linked == 0 {
		return 100
	}
	return float64(reach) / float64(linked) * 100
}

// ShouldAlert is true when any criterion is violated or too few matches have a highlight at all.
func (a HighlightAudit) ShouldAlert(minLinkedPct float64) bool {
	total := a.Checked + a.Missing
	return len(a.Violations) > 0 || (total > 0 && float64(a.Checked)/float64(total)*100 < minLinkedPct)
}

// SortedRules returns violated rule codes in stable order for log/alert text.
func (a HighlightAudit) SortedRules() []string {
	keys := make([]string, 0, len(a.ByRule))
	for k := range a.ByRule {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}
