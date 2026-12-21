package domain

import (
	"fmt"
	"time"
)

// Invariant rule codes reported by CheckLinkedVideo / CheckMatchLinks (stable: used in logs, traces, alerts).
const (
	RuleNotOfficial       = "NOT_OFFICIAL_CHANNEL"
	RulePublishedTooEarly = "PUBLISHED_BEFORE_MATCH_END"
	RulePublishedTooLate  = "PUBLISHED_TOO_LATE"
	RuleBadDuration       = "DURATION_OUT_OF_RANGE"
	RuleNonFootball       = "NON_FOOTBALL_TITLE"
	RuleTeamMismatch      = "TITLE_TEAM_MISMATCH"
	RulePrimaryIsBackup   = "PRIMARY_EQUALS_BACKUP"
	RuleBackupNoPrimary   = "BACKUP_WITHOUT_PRIMARY"
	RuleRegionMissing     = "REGION_INFO_MISSING"
	RuleJSONMissing       = "HIGHLIGHT_VIDEOS_MISSING_LINK"
)

// LinkedVideo is the minimum fact set needed to judge whether a video may stay linked to a match.
type LinkedVideo struct {
	VideoID         string
	Role            string
	Title           string
	Official        bool
	PublishedAt     *time.Time
	DurationSeconds int
	Tier            int
	ChannelHandle   string
	HasKeyword      bool
	IsShort         bool
	Verdict         string
}

// Violation is one broken highlight criterion.
type Violation struct {
	Rule    string
	VideoID string
	Detail  string
}

func (v Violation) String() string {
	return fmt.Sprintf("%s(%s): %s", v.Rule, v.VideoID, v.Detail)
}

// CheckLinkedVideo is the single definition of the criteria every linked highlight must satisfy,
// shared by the write gate, the daily audit and the coverage tool.
func CheckLinkedVideo(m Match, v LinkedVideo) []Violation {
	var out []Violation
	add := func(rule, detail string) {
		out = append(out, Violation{Rule: rule, VideoID: v.VideoID, Detail: detail})
	}
	if !v.Official {
		add(RuleNotOfficial, "channel is not in the official whitelist")
	}
	if v.PublishedAt != nil && !m.UTCDate.IsZero() && v.PublishedAt.Before(m.UTCDate.Add(30*time.Minute)) {
		add(RulePublishedTooEarly, "published before kickoff+30m")
	}
	if v.PublishedAt != nil && !m.UTCDate.IsZero() && v.PublishedAt.After(m.UTCDate.Add(21*24*time.Hour)) {
		add(RulePublishedTooLate, "published more than 21 days after kickoff")
	}
	if v.DurationSeconds <= 0 || v.DurationSeconds < 45 || v.DurationSeconds > 2400 {
		add(RuleBadDuration, fmt.Sprintf("%ds outside 45..2400", v.DurationSeconds))
	}
	if IsNonFootballTitle(v.Title) {
		add(RuleNonFootball, v.Title)
	}
	if v.Title != "" && v.Tier != 1 &&
		!TeamMatchesTitle(v.Title, m.HomeTeamName) && !TeamMatchesTitle(v.Title, m.AwayTeamName) {
		add(RuleTeamMismatch, "title names neither team: "+v.Title)
	}
	return append(out, evidenceViolations(m, v)...)
}

// CheckMatchLinks validates the structural consistency of a match's linked columns (no network needed).
func CheckMatchLinks(m Match) []Violation {
	var out []Violation
	primary, backup := derefStr(m.HighlightVideoID), derefStr(m.BackupHighlightVideoID)
	switch {
	case backup != "" && primary == "":
		out = append(out, Violation{Rule: RuleBackupNoPrimary, VideoID: backup, Detail: "backup linked without primary"})
	case backup != "" && backup == primary:
		out = append(out, Violation{Rule: RulePrimaryIsBackup, VideoID: primary, Detail: "primary and backup are the same video"})
	}
	if primary != "" && m.RegionInfo == nil {
		out = append(out, Violation{Rule: RuleRegionMissing, VideoID: primary, Detail: "primary has no region info"})
	}
	if len(m.HighlightVideos) > 0 {
		have := map[string]bool{}
		for _, v := range m.HighlightVideos {
			have[v.VideoID] = true
		}
		for _, id := range []string{primary, backup} {
			if id != "" && !have[id] {
				out = append(out, Violation{Rule: RuleJSONMissing, VideoID: id, Detail: "linked id absent from highlight_videos"})
			}
		}
	}
	return out
}

func derefStr(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
