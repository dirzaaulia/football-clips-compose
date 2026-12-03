package domain

import (
	"time"
)

// Match represents a football fixture entity in the domain layer.
type Match struct {
	ID               int64      `json:"id"`
	CompetitionID    string     `json:"competition_id"`
	CompetitionName  string     `json:"competition_name"`
	UTCDate          time.Time  `json:"utc_date"`
	Status           string     `json:"status"` // TIMED, SCHEDULED, IN_PLAY, PAUSED, FINISHED, POSTPONED, CANCELLED
	Matchday         *int       `json:"matchday,omitempty"`
	HomeTeamID       *int64     `json:"home_team_id,omitempty"`
	HomeTeamName     string     `json:"home_team_name"`
	HomeTeamCrest    *string    `json:"home_team_crest,omitempty"`
	AwayTeamID       *int64     `json:"away_team_id,omitempty"`
	AwayTeamName     string     `json:"away_team_name"`
	AwayTeamCrest    *string    `json:"away_team_crest,omitempty"`
	HomeScore        *int       `json:"home_score,omitempty"`
	AwayScore        *int       `json:"away_score,omitempty"`
	HomePenalties    *int       `json:"home_penalties,omitempty"`
	AwayPenalties    *int       `json:"away_penalties,omitempty"`
	HighlightVideoID       *string     `json:"highlight_video_id,omitempty"`
	BackupHighlightVideoID *string     `json:"backup_highlight_video_id,omitempty"`
	LastYouTubeCheck       *time.Time  `json:"last_youtube_check,omitempty"`
	RegionInfo             *RegionInfo `json:"youtube_region_info,omitempty"`
	BackupRegionInfo       *RegionInfo `json:"backup_youtube_region_info,omitempty"`
	Season                 int         `json:"season"`
	DisplayClock     *string     `json:"display_clock,omitempty"`
	UpdatedAt        time.Time   `json:"updated_at"`
}

// RegionInfo stores YouTube availability and geo-restriction metadata.
type RegionInfo struct {
	Terminal              bool     `json:"terminal,omitempty"`
	Status                string   `json:"status,omitempty"`
	Reason                string   `json:"reason,omitempty"`
	SweepCount            int      `json:"sweep_count,omitempty"`
	Allowed               []string `json:"allowed,omitempty"`
	Blocked               []string `json:"blocked,omitempty"`
	TargetMarketExhausted bool     `json:"target_market_exhausted,omitempty"`
	WatchabilityPct       float64  `json:"watchability_pct,omitempty"`
	Tier                  int      `json:"tier,omitempty"`
	DurationSeconds       int      `json:"duration_seconds,omitempty"`
	Embeddable            *bool    `json:"embeddable,omitempty"`
}

// IsLive returns true if the match is actively in progress.
func (m Match) IsLive() bool {
	return m.Status == "IN_PLAY" || m.Status == "PAUSED"
}

// IsFinished returns true if the match has concluded.
func (m Match) IsFinished() bool {
	return m.Status == "FINISHED"
}

// HasGeoDeficit returns true if combined Primary U Backup watchability still leaves blocked countries uncovered.
func (m Match) HasGeoDeficit() bool {
	if m.RegionInfo == nil {
		return false
	}
	if CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo) < 99.9 {
		return true
	}
	if m.BackupRegionInfo == nil && !IsTargetMarketCatered(m.RegionInfo) {
		return true
	}
	return false
}

// NeedsAuthorityUpgrade returns true if a linked match is using a Tier 0 third-party fallback
// within the 72h official upload window and should check zero-quota RSS for a Tier 1 upgrade.
func (m Match) NeedsAuthorityUpgrade(now time.Time) bool {
	if m.HighlightVideoID == nil || *m.HighlightVideoID == "" || m.RegionInfo == nil || m.UTCDate.IsZero() {
		return false
	}
	if m.RegionInfo.Terminal || m.RegionInfo.Status == "OPTIMAL_LINKED" || m.RegionInfo.Tier != 0 {
		return false
	}
	if now.Sub(m.UTCDate).Hours() >= 72.0 {
		return false
	}
	return m.RegionInfo.SweepCount < 15
}

// NeedsHighlight returns true if match is finished, not terminal or optimal, and either has no highlight,
// has a cumulative geo deficit (<99.9% WW) within 14d, or needs a Tier 0 -> Tier 1 authority upgrade (<72h).
func (m Match) NeedsHighlight(now ...time.Time) bool {
	if !m.IsFinished() {
		return false
	}
	if m.RegionInfo != nil {
		if m.RegionInfo.Terminal || m.RegionInfo.TargetMarketExhausted || m.RegionInfo.Status == "OPTIMAL_LINKED" {
			return false
		}
	}
	if m.HighlightVideoID == nil || *m.HighlightVideoID == "" {
		return true
	}
	curTime := time.Now().UTC()
	if len(now) > 0 {
		curTime = now[0]
	}
	if curTime.Sub(m.UTCDate).Hours() < 336.0 { // < 14 days
		sweepCount := 0
		if m.RegionInfo != nil {
			sweepCount = m.RegionInfo.SweepCount
		}
		if sweepCount < 15 && (m.HasGeoDeficit() || m.NeedsAuthorityUpgrade(curTime)) {
			return true
		}
	}
	return false
}
