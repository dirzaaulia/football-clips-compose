package daemon

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// videoState is YouTube's current view of a linked video.
type videoState struct {
	Allowed    []string
	Blocked    []string
	Embeddable bool
}

// restrictionPatch returns only what YouTube restricts today, or nil when it restricts nothing.
func restrictionPatch(s videoState) map[string]any {
	patch := map[string]any{}
	if len(s.Allowed) > 0 || len(s.Blocked) > 0 {
		reg := &domain.RegionInfo{Allowed: s.Allowed, Blocked: s.Blocked}
		patch["watchability_pct"] = domain.CalculateWorldwideWatchability(reg)
		if len(s.Allowed) > 0 {
			patch["allowed"] = s.Allowed
		} else {
			patch["blocked"] = s.Blocked
		}
	}
	if !s.Embeddable {
		patch["embeddable"] = false
	}
	if len(patch) == 0 {
		return nil
	}
	return patch
}

// refreshRestrictions keeps stored region data current so users are never offered a video that became blocked.
func refreshRestrictions(ctx context.Context, d *cycleDeps, states map[string]videoState) int64 {
	var changed int64
	for id, state := range states {
		patch := restrictionPatch(state)
		if patch == nil {
			continue
		}
		n, err := d.repo.ApplyVideoRestriction(ctx, id, patch)
		if err != nil {
			d.logger.Warn("[REGION_REFRESH_WARN]", slog.String("video_id", id), slog.String("err", err.Error()))
			continue
		}
		changed += n
	}
	return changed
}
