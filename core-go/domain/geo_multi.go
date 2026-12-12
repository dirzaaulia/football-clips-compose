package domain

import "strings"

// PlaybackResolution models the server-resolved playable video for a target country.
type PlaybackResolution struct {
	VideoID        string `json:"video_id"`
	PlaybackMode   string `json:"playback_mode"`
	BlockedCountry string `json:"blocked_country,omitempty"`
	Country        string `json:"country,omitempty"`
	Reason         string `json:"reason"`
	CandidateCount int    `json:"candidate_count"`
}

type playbackCandidate struct {
	videoID string
	reg     *RegionInfo
}

// CombinedVideosWatchabilityPct computes exact union coverage across N regional highlight entries.
func CombinedVideosWatchabilityPct(videos []*RegionInfo) float64 {
	const total = 249.0
	if len(videos) == 0 {
		return 0.0
	}
	for _, v := range videos {
		if v != nil && !HasBlockedCountries(v) {
			return 100.0
		}
	}
	// Union allowed sets if all entries are allowlists; otherwise track countries still blocked by ALL entries.
	if pct, ok := unionAllowlistPct(videos, total); ok {
		return pct
	}
	blockedByPrimary := firstBlockedList(videos)
	if len(blockedByPrimary) == 0 {
		return bestIndividualPct(videos)
	}
	remaining := 0
	for _, code := range blockedByPrimary {
		if !anyAllowsCountry(videos, code) {
			remaining++
		}
	}
	avail := total - float64(remaining)
	if avail < 0 {
		avail = 0
	}
	return avail / total * 100.0
}

// CountNewlyCoveredAcrossSet returns how many countries uncovered by existing are unlocked by candidate.
func CountNewlyCoveredAcrossSet(existing []*RegionInfo, candidate *RegionInfo) int {
	if candidate == nil {
		return 0
	}
	if len(existing) == 0 {
		return int(CalculateWorldwideWatchability(candidate) / 100.0 * 249.0)
	}
	if CombinedVideosWatchabilityPct(existing) >= 99.9 {
		return 0
	}
	withCand := make([]*RegionInfo, 0, len(existing)+1)
	withCand = append(withCand, existing...)
	withCand = append(withCand, candidate)
	delta := CombinedVideosWatchabilityPct(withCand) - CombinedVideosWatchabilityPct(existing)
	if delta <= 0 {
		return 0
	}
	gain := int(delta / 100.0 * 249.0 + 0.5)
	if gain < 1 {
		return 1
	}
	return gain
}

// ResolveMatchPlayback selects the best playable video for a country, preferring embeddable videos first.
func ResolveMatchPlayback(m Match, country string) PlaybackResolution {
	cands := collectMatchCandidates(m)
	if len(cands) == 0 {
		return PlaybackResolution{PlaybackMode: "unavailable", Country: country, Reason: "NO_VIDEO"}
	}
	if m.PlaybackMode != nil && *m.PlaybackMode == "external" {
		return resolveExternalOnly(cands, country)
	}
	if chosen, ok := findFirstMatching(cands, country, true); ok {
		return PlaybackResolution{
			VideoID: chosen.videoID, PlaybackMode: "embed",
			Country: country, Reason: "OK", CandidateCount: len(cands),
		}
	}
	if chosen, ok := findFirstMatching(cands, country, false); ok {
		return PlaybackResolution{
			VideoID: chosen.videoID, PlaybackMode: "external",
			Country: country, Reason: "EMBED_DISABLED", CandidateCount: len(cands),
		}
	}
	return PlaybackResolution{
		VideoID: cands[0].videoID, PlaybackMode: "region_blocked",
		BlockedCountry: country, Country: country,
		Reason: "REGION_BLOCKED", CandidateCount: len(cands),
	}
}

func resolveExternalOnly(cands []playbackCandidate, country string) PlaybackResolution {
	if chosen, ok := findFirstMatching(cands, country, false); ok {
		return PlaybackResolution{
			VideoID: chosen.videoID, PlaybackMode: "external",
			Country: country, Reason: "EXTERNAL_ONLY", CandidateCount: len(cands),
		}
	}
	return PlaybackResolution{
		VideoID: cands[0].videoID, PlaybackMode: "region_blocked",
		BlockedCountry: country, Country: country,
		Reason: "REGION_BLOCKED", CandidateCount: len(cands),
	}
}

func collectMatchCandidates(m Match) []playbackCandidate {
	seen := make(map[string]struct{})
	var out []playbackCandidate
	add := func(id string, reg *RegionInfo) {
		if id == "" {
			return
		}
		if _, ok := seen[id]; ok {
			return
		}
		seen[id] = struct{}{}
		out = append(out, playbackCandidate{videoID: id, reg: reg})
	}
	if m.HighlightVideoID != nil {
		add(*m.HighlightVideoID, m.RegionInfo)
	}
	if m.BackupHighlightVideoID != nil {
		add(*m.BackupHighlightVideoID, m.BackupRegionInfo)
	}
	for _, v := range m.HighlightVideos {
		add(v.VideoID, v.YouTubeRegionInfo)
	}
	return out
}

func findFirstMatching(cands []playbackCandidate, country string, requireEmbed bool) (playbackCandidate, bool) {
	for _, c := range cands {
		if !IsCountryAllowed(c.reg, country) {
			continue
		}
		isEmb := c.reg == nil || c.reg.Embeddable == nil || *c.reg.Embeddable
		if requireEmbed && !isEmb {
			continue
		}
		return c, true
	}
	return playbackCandidate{}, false
}

func unionAllowlistPct(videos []*RegionInfo, total float64) (float64, bool) {
	union := make(map[string]struct{})
	for _, v := range videos {
		if v == nil || len(v.Allowed) == 0 || len(v.Blocked) > 0 {
			return 0, false
		}
		for _, c := range v.Allowed {
			union[strings.ToUpper(c)] = struct{}{}
		}
	}
	if len(union) == 0 {
		return 0, false
	}
	pct := float64(len(union)) / total * 100.0
	if pct > 100.0 {
		return 100.0, true
	}
	return pct, true
}

func firstBlockedList(videos []*RegionInfo) []string {
	for _, v := range videos {
		if v != nil && len(v.Blocked) > 0 {
			return v.Blocked
		}
	}
	return nil
}

func anyAllowsCountry(videos []*RegionInfo, code string) bool {
	for _, v := range videos {
		if v != nil && IsCountryAllowed(v, code) {
			return true
		}
	}
	return false
}

func bestIndividualPct(videos []*RegionInfo) float64 {
	best := 0.0
	for _, v := range videos {
		if p := CalculateWorldwideWatchability(v); p > best {
			best = p
		}
	}
	return best
}
