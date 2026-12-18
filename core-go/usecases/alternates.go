package usecases

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type alternateAdder interface {
	AddAlternateHighlights(ctx context.Context, matchID int64, alts []domain.VideoMetadata) error
}

// linkAlternates adds the videos that open the most countries the pair still misses, so a viewer anywhere gets the
// best video for their own country. It never touches primary or backup, never searches YouTube (it only reads the
// candidates already found) and never notifies anyone.
func (uc *FindHighlightUseCase) linkAlternates(
	ctx context.Context,
	match domain.Match,
	primaryID string,
	primaryReg *domain.RegionInfo,
	backupReg *domain.RegionInfo,
	candidates []domain.VideoCandidate,
) {
	adder, ok := uc.matchRepo.(alternateAdder)
	if !ok || uc.isShadowMode || primaryReg == nil {
		return
	}
	known := knownVideoIDs(match, primaryID)
	existing := domain.MatchRegions(match)
	existing = withPair(existing, primaryReg, backupReg, match)
	room := domain.MaxCoverageSet - len(known)
	pool := alternatePool(match, candidates, known)
	var added []domain.VideoMetadata
	for _, c := range domain.SelectAlternates(existing, pool, room) {
		if uc.verifiedSameMatch(ctx, match, c) {
			reg := buildCandidateRegion(c)
			added = append(added, buildVideoMetadata(c.VideoID, c, "ALTERNATE", reg))
			existing = append(existing, reg)
		}
	}
	if len(added) == 0 {
		return
	}
	if err := adder.AddAlternateHighlights(ctx, match.ID, added); err != nil {
		uc.logger.Warn("[ALTERNATE_LINK_FAILED]", slog.Int64("match_id", match.ID), slog.String("err", err.Error()))
		return
	}
	uc.logger.Info("[ALTERNATES_LINKED]", slog.Int64("match_id", match.ID), slog.Int("added", len(added)),
		slog.Float64("set_pct", domain.CombinedVideosWatchabilityPct(existing)))
}

// withPair makes sure the freshly chosen primary and backup are part of the regions, even when the match
// struct was loaded before they were linked.
func withPair(regions []*domain.RegionInfo, primary, backup *domain.RegionInfo, m domain.Match) []*domain.RegionInfo {
	if len(regions) == 0 || m.RegionInfo == nil {
		regions = append(regions, primary)
	}
	if backup != nil && m.BackupRegionInfo == nil {
		regions = append(regions, backup)
	}
	return regions
}

func knownVideoIDs(m domain.Match, primaryID string) map[string]struct{} {
	ids := map[string]struct{}{primaryID: {}}
	if m.BackupHighlightVideoID != nil && *m.BackupHighlightVideoID != "" {
		ids[*m.BackupHighlightVideoID] = struct{}{}
	}
	for _, v := range m.HighlightVideos {
		ids[v.VideoID] = struct{}{}
	}
	return ids
}

func alternatePool(m domain.Match, cands []domain.VideoCandidate, known map[string]struct{}) []domain.VideoCandidate {
	var fresh []domain.VideoCandidate
	for _, c := range cands {
		if _, dup := known[c.VideoID]; !dup {
			fresh = append(fresh, c)
		}
	}
	return EligibleCandidates(m, fresh, "ALTERNATE")
}

// verifiedSameMatch asks the AI gateway whether the candidate is this match, as for the backup.
func (uc *FindHighlightUseCase) verifiedSameMatch(ctx context.Context, m domain.Match, c domain.VideoCandidate) bool {
	if uc.aiGateway == nil {
		return false
	}
	eval, err := uc.aiGateway.EvaluateCandidates(ctx, m, []domain.VideoCandidate{c})
	return err == nil && eval != nil && eval.Verdict == "ACCEPTED"
}
