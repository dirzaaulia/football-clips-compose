package main

import (
	"context"
	"fmt"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// junkLinks returns the linked videos that break the shared highlight gate (CheckLinkedVideo plus the title rules).
// A club's own upload that only lacks a highlight word is listed as UNVERIFIED, not replaced: only a verdict can judge it.
func (r *report) junkLinks(ctx context.Context, m domain.Match) []string {
	var bad []string
	links := []struct {
		id  *string
		reg *domain.RegionInfo
		tag string
	}{{m.HighlightVideoID, m.RegionInfo, "PRIMARY"}, {m.BackupHighlightVideoID, m.BackupRegionInfo, "BACKUP"}}
	for _, l := range links {
		if l.id == nil || *l.id == "" {
			continue
		}
		cand, err := r.repo.CatalogVideo(ctx, *l.id)
		if err != nil {
			continue
		}
		reason := r.gateReason(ctx, m, cand, l.reg, l.tag)
		switch reason {
		case "":
		case domain.RuleNoEvidence + "/club":
			fmt.Printf("UNVERIFIED %s %d %s | %s\n", m.CompetitionID, m.ID, *l.id, cand.Title)
		default:
			fmt.Printf("JUNK %s %d %s %s | %s\n", m.CompetitionID, m.ID, *l.id, reason, cand.Title)
			bad = append(bad, *l.id)
		}
	}
	return bad
}

func (r *report) gateReason(
	ctx context.Context, m domain.Match, cand domain.VideoCandidate, reg *domain.RegionInfo, role string,
) string {
	if r.yt.RejectsTitle(cand.Title) {
		return "TAXONOMY"
	}
	if reg != nil {
		cand.DurationSeconds = reg.DurationSeconds
	}
	cand.Tier = 1
	cand.HasKeyword = r.yt.HasKeyword(cand.Title)
	cand.IsShort = r.yt.IsShort(ctx, cand.VideoID, cand.DurationSeconds)
	cand = r.uc.VerifyCandidates(ctx, m, []domain.VideoCandidate{cand})[0]
	for _, v := range domain.CheckLinkedVideo(m, linked(cand, role)) {
		if v.Rule == domain.RulePublishedTooEarly || v.Rule == domain.RuleNotOfficial {
			continue
		}
		if v.Rule == domain.RuleNoEvidence && domain.IsClubChannelFor(m, cand.ChannelHandle) {
			return domain.RuleNoEvidence + "/club"
		}
		return v.Rule
	}
	return ""
}

func linked(c domain.VideoCandidate, role string) domain.LinkedVideo {
	return domain.LinkedVideo{
		VideoID: c.VideoID, Role: role, Title: c.Title, Official: true, PublishedAt: c.PublishedAt,
		DurationSeconds: c.DurationSeconds, Tier: c.Tier, ChannelHandle: c.ChannelHandle,
		HasKeyword: c.HasKeyword, IsShort: c.IsShort, Verdict: c.Verdict,
	}
}

// replaceJunk unlinks the junk videos and searches the match again, without any push.
func (r *report) replaceJunk(ctx context.Context, m domain.Match, bad []string) {
	trace, err := r.uc.ResyncMatch(ctx, m, bad)
	if err != nil {
		fmt.Printf("REPLACE_FAILED %d %v\n", m.ID, err)
		return
	}
	fmt.Printf("REPLACED %d %s\n", m.ID, trace.Outcome)
}
