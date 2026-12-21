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
		if needsReplace && r.cfg.backupsOnly {
			continue
		}
		if !r.cfg.force && m.RegionInfo != nil && (m.RegionInfo.Terminal || m.RegionInfo.TargetMarketExhausted) {
			continue
		}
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
		replaced, linked := r.processBackfillRow(ctx, m, needsReplace, combined)
		if replaced {
			primaryUpgraded++
		}
		if linked {
			backupLinked++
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

// applyChannelTiers stamps each candidate with its channel's configured tier.
func applyChannelTiers(cands []domain.VideoCandidate, tiers map[string]int) {
	for i := range cands {
		if cands[i].ChannelID == nil {
			continue
		}
		if t, ok := tiers[*cands[i].ChannelID]; ok {
			cands[i].Tier = t
		}
	}
}

func (r *auditRunner) tryReplacePrimary(ctx context.Context, m domain.Match, cands []domain.VideoCandidate) bool {
	valid := filterBackfillValid(ctx, r, m, cands)
	if len(valid) == 0 {
		return false
	}
	eval, err := r.aiClient.EvaluateCandidates(ctx, m, valid)
	if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
		return false
	}
	for _, c := range valid {
		if c.VideoID == eval.VideoID {
			emb := c.IsEmbeddable
			reg := &domain.RegionInfo{
				Allowed:         c.AllowedCountries,
				Blocked:         c.BlockedCountries,
				Embeddable:      &emb,
				WatchabilityPct: c.WatchabilityPct,
				Tier:            c.Tier,
				DurationSeconds: c.DurationSeconds,
			}
			meta := domain.VideoMetadata{
				VideoID:           c.VideoID,
				Title:             c.Title,
				Channel:           c.ChannelHandle,
				ChannelHandle:     c.ChannelHandle,
				Source:            c.Source,
				Role:              "PRIMARY",
				IsWorldwide:       !domain.HasBlockedCountries(reg),
				YouTubeRegionInfo: reg,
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
	existing := []*domain.RegionInfo{m.RegionInfo}
	if m.BackupRegionInfo != nil {
		existing = append(existing, m.BackupRegionInfo)
	}
	linkedAny := false
	for step := 0; step < 3 && domain.CombinedVideosWatchabilityPct(existing) < 99.9; step++ {
		complementary := filterBackfillValid(ctx, r, m, filterBackfillComplementary(m, primaryID, existing, cands))
		if len(complementary) == 0 {
			break
		}
		eval, err := r.aiClient.EvaluateCandidates(ctx, m, complementary)
		if err != nil || eval == nil || eval.Verdict != "ACCEPTED" {
			break
		}
		chosen, ok := findCandidateByID(complementary, eval.VideoID)
		if !ok {
			break
		}
		bReg := r.persistBackfillBackupChoice(ctx, m, primaryID, currCombined, existing, chosen)
		existing = append(existing, bReg)
		linkedAny = true
	}
	return linkedAny
}

func filterBackfillComplementary(
	m domain.Match,
	primaryID string,
	existing []*domain.RegionInfo,
	cands []domain.VideoCandidate,
) []domain.VideoCandidate {
	var embeddable, fallback []domain.VideoCandidate
	for _, c := range cands {
		if c.VideoID == "" || c.VideoID == primaryID {
			continue
		}
		if m.BackupHighlightVideoID != nil && c.VideoID == *m.BackupHighlightVideoID {
			continue
		}
		emb := c.IsEmbeddable
		cReg := &domain.RegionInfo{
			Allowed: c.AllowedCountries, Blocked: c.BlockedCountries, Embeddable: &emb,
			WatchabilityPct: c.WatchabilityPct, Tier: c.Tier, DurationSeconds: c.DurationSeconds,
		}
		if domain.CountNewlyCoveredAcrossSet(existing, cReg) <= 0 {
			continue
		}
		if c.IsEmbeddable {
			embeddable = append(embeddable, c)
		} else {
			fallback = append(fallback, c)
		}
	}
	if len(embeddable) > 0 {
		return embeddable
	}
	return fallback
}

func findCandidateByID(cands []domain.VideoCandidate, id string) (domain.VideoCandidate, bool) {
	for _, c := range cands {
		if c.VideoID == id {
			return c, true
		}
	}
	return domain.VideoCandidate{}, false
}

func (r *auditRunner) persistBackfillBackupChoice(
	ctx context.Context,
	m domain.Match,
	primaryID string,
	currCombined float64,
	existing []*domain.RegionInfo,
	c domain.VideoCandidate,
) *domain.RegionInfo {
	emb := c.IsEmbeddable
	bReg := &domain.RegionInfo{
		Allowed: c.AllowedCountries, Blocked: c.BlockedCountries, Embeddable: &emb,
		WatchabilityPct: c.WatchabilityPct, Tier: c.Tier, DurationSeconds: c.DurationSeconds,
	}
	meta := domain.VideoMetadata{
		VideoID: c.VideoID, Title: c.Title, Channel: c.ChannelHandle, ChannelHandle: c.ChannelHandle,
		Source: c.Source, Role: "BACKUP", IsWorldwide: !domain.HasBlockedCountries(bReg), YouTubeRegionInfo: bReg,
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
		slog.Float64("after_ww", domain.CombinedVideosWatchabilityPct(append(existing, bReg))),
	)
	return bReg
}

// processBackfillRow discovers official candidates for one match and replaces the primary or links a backup.
func (r *auditRunner) processBackfillRow(ctx context.Context, m domain.Match, needsReplace bool, combined float64) (bool, bool) {
	channels, _ := r.repo.GetMatchChannels(ctx, m)
	tiers, _ := r.repo.GetMatchChannelTiers(ctx, m)
	cands, err := r.ytClient.DiscoverCandidates(ctx, m, channels)
	if err != nil || len(cands) == 0 {
		if !r.cfg.dryRun && !needsReplace {
			_ = markBackupAudited(ctx, r.pool, m.ID)
		}
		return false, false
	}
	cands, _ = r.ytClient.EnrichCandidateDetails(ctx, cands)
	applyChannelTiers(cands, tiers)
	if needsReplace {
		return r.tryReplacePrimary(ctx, m, cands), false
	}
	if r.tryUpgradeOrAttachBackup(ctx, m, cands, combined) {
		return false, true
	}
	if !r.cfg.dryRun {
		_ = markBackupAudited(ctx, r.pool, m.ID)
	}
	return false, false
}
