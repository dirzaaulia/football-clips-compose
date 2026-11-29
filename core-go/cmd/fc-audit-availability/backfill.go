package main

import (
	"context"
	"log/slog"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

func (r *auditRunner) runPhase2Backfill(ctx context.Context, rows []auditMatchRow) error {
	var processed, primaryUpgraded, backupLinked, skippedBudget, skippedStamped int
	for _, row := range rows {
		if ctx.Err() != nil {
			break
		}
		m := row.Match
		needsReplace := row.PrimaryDead || m.HighlightVideoID == nil || *m.HighlightVideoID == ""
		combined := 0.0
		if !needsReplace && m.RegionInfo != nil {
			combined = domain.CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo)
		}
		if !needsReplace && combined >= 99.9 {
			continue
		}
		if !needsReplace && row.HasAuditStamp && !r.cfg.force {
			skippedStamped++
			continue
		}
		if r.ytClient.GetQuotaUsed() >= r.cfg.quotaBudget {
			skippedBudget++
			continue
		}
		if r.cfg.limit > 0 && processed >= r.cfg.limit {
			break
		}

		processed++
		channels, _ := r.repo.GetMatchChannels(ctx, m)
		tiers, _ := r.repo.GetMatchChannelTiers(ctx, m)
		cands, err := r.ytClient.DiscoverCandidates(ctx, m, channels)
		if err != nil || len(cands) == 0 {
			if !r.cfg.dryRun && !needsReplace {
				_ = markBackupAudited(ctx, r.pool, m.ID)
			}
			continue
		}
		cands, _ = r.ytClient.EnrichCandidateDetails(ctx, cands)
		for i := range cands {
			if cands[i].ChannelID != nil {
				if t, ok := tiers[*cands[i].ChannelID]; ok {
					cands[i].Tier = t
				}
			}
		}

		if needsReplace {
			if r.tryReplacePrimary(ctx, m, cands) {
				primaryUpgraded++
			}
			continue
		}

		if r.tryUpgradeOrAttachBackup(ctx, m, cands, combined) {
			backupLinked++
		} else if !r.cfg.dryRun {
			_ = markBackupAudited(ctx, r.pool, m.ID)
		}
	}

	r.logger.Info("[PHASE2_BACKFILL_COMPLETE]",
		slog.Int("matches_processed", processed),
		slog.Int("primary_replaced", primaryUpgraded),
		slog.Int("backups_or_upgrades_linked", backupLinked),
		slog.Int("skipped_already_audited", skippedStamped),
		slog.Int("deferred_quota_budget", skippedBudget),
		slog.Int("total_quota_used", r.ytClient.GetQuotaUsed()),
	)
	return nil
}

func (r *auditRunner) tryReplacePrimary(ctx context.Context, m domain.Match, cands []domain.VideoCandidate) bool {
	eval, err := r.aiClient.EvaluateCandidates(ctx, m, cands)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return false
	}
	for _, c := range cands {
		if c.VideoID == eval.VideoID {
			reg := &domain.RegionInfo{
				Allowed:         c.AllowedCountries,
				Blocked:         c.BlockedCountries,
				WatchabilityPct: c.WatchabilityPct,
				Tier:            c.Tier,
				DurationSeconds: c.DurationSeconds,
			}
			meta := map[string]any{
				"video_id":            c.VideoID,
				"title":               c.Title,
				"channel":             c.ChannelHandle,
				"channel_handle":      c.ChannelHandle,
				"source":              c.Source,
				"role":                "PRIMARY",
				"is_worldwide":        !domain.HasBlockedCountries(reg),
				"youtube_region_info": reg,
			}
			if !r.cfg.dryRun {
				_ = saveBackfillPrimary(ctx, r.pool, m.ID, c.VideoID, reg, meta)
			}
			return true
		}
	}
	return false
}

func (r *auditRunner) tryUpgradeOrAttachBackup(
	ctx context.Context,
	m domain.Match,
	cands []domain.VideoCandidate,
	currCombined float64,
) bool {
	primaryID := *m.HighlightVideoID
	var complementary []domain.VideoCandidate
	for _, c := range cands {
		if c.VideoID == "" || c.VideoID == primaryID {
			continue
		}
		if m.BackupHighlightVideoID != nil && c.VideoID == *m.BackupHighlightVideoID {
			continue
		}
		cReg := &domain.RegionInfo{
			Allowed:         c.AllowedCountries,
			Blocked:         c.BlockedCountries,
			WatchabilityPct: c.WatchabilityPct,
			Tier:            c.Tier,
			DurationSeconds: c.DurationSeconds,
		}
		if domain.CountNewlyCoveredCountries(m.RegionInfo, cReg) <= 0 {
			continue
		}
		if domain.CombinedWatchabilityPct(m.RegionInfo, cReg) <= currCombined+0.1 {
			continue
		}
		complementary = append(complementary, c)
	}
	if len(complementary) == 0 {
		return false
	}

	eval, err := r.aiClient.EvaluateCandidates(ctx, m, complementary)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return false
	}
	for _, c := range complementary {
		if c.VideoID == eval.VideoID {
			bReg := &domain.RegionInfo{
				Allowed:         c.AllowedCountries,
				Blocked:         c.BlockedCountries,
				WatchabilityPct: c.WatchabilityPct,
				Tier:            c.Tier,
				DurationSeconds: c.DurationSeconds,
			}
			meta := map[string]any{
				"video_id":            c.VideoID,
				"title":               c.Title,
				"channel":             c.ChannelHandle,
				"channel_handle":      c.ChannelHandle,
				"source":              c.Source,
				"role":                "BACKUP",
				"is_worldwide":        !domain.HasBlockedCountries(bReg),
				"youtube_region_info": bReg,
			}
			if !r.cfg.dryRun {
				_ = saveBackfillBackup(ctx, r.pool, m.ID, c.VideoID, bReg, meta)
			}
			r.logger.Info("[AUDIT_BACKUP_LINKED]",
				slog.Int64("match_id", m.ID),
				slog.Int("season", m.Season),
				slog.String("primary_id", primaryID),
				slog.String("backup_id", c.VideoID),
				slog.Float64("before_ww", currCombined),
				slog.Float64("after_ww", domain.CombinedWatchabilityPct(m.RegionInfo, bReg)),
			)
			return true
		}
	}
	return false
}
