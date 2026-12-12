package main

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/jackc/pgx/v5/pgxpool"
)

type auditConfig struct {
	phase       string
	season      string
	quotaBudget int
	limit       int
	dryRun      bool
	force       bool
	backupsOnly bool
}

type auditRunner struct {
	pool     *pgxpool.Pool
	repo     *postgres.Repository
	ytClient *youtube.Client
	aiClient *aigw.Client
	ytKey    string
	logger   *slog.Logger
	cfg      auditConfig
}

type liveVideoMeta struct {
	ChannelID       string
	DurationSeconds int
	Embeddable      bool
	Allowed         []string
	Blocked         []string
	WatchabilityPct float64
}

func parseDur(iso string) int {
	return youtube.ParseISODuration(iso)
}

func (r *auditRunner) Run(ctx context.Context) error {
	rows, err := loadAuditMatches(ctx, r.pool, r.cfg.season)
	if err != nil {
		return err
	}
	r.logger.Info("[AUDIT_START]",
		slog.String("phase", r.cfg.phase),
		slog.String("season", r.cfg.season),
		slog.Int("total_matches", len(rows)),
		slog.Int("quota_budget", r.cfg.quotaBudget),
		slog.Bool("dry_run", r.cfg.dryRun),
	)

	if r.cfg.phase == "official-audit" {
		return r.runPhaseOfficialAudit(ctx, rows)
	}
	if r.cfg.phase == "verify-zero-quota" {
		return r.runPhaseVerifyZeroQuota(ctx, rows)
	}
	if r.cfg.phase == "audit" || r.cfg.phase == "all" {
		if err := r.runPhase1Audit(ctx, rows); err != nil {
			return err
		}
	}
	if r.cfg.phase == "backfill" || r.cfg.phase == "all" {
		if err := r.runPhase2Backfill(ctx, rows); err != nil {
			return err
		}
	}
	return nil
}

func (r *auditRunner) fetchLiveVideosMap(ctx context.Context, ids []string) (map[string]liveVideoMeta, int, error) {
	httpClient := &http.Client{Timeout: 20 * time.Second}
	out := make(map[string]liveVideoMeta, len(ids))
	calls := 0
	for start := 0; start < len(ids); start += 50 {
		end := min(start+50, len(ids))
		calls++
		if err := fetchLiveVideosBatch(ctx, httpClient, r.ytKey, ids[start:end], out); err != nil {
			return out, calls, err
		}
	}
	return out, calls, nil
}

func (r *auditRunner) runPhase1Audit(ctx context.Context, rows []auditMatchRow) error {
	allIDs := collectAuditVideoIDs(rows)
	liveMap, calls, err := r.fetchLiveVideosMap(ctx, allIDs)
	if err != nil {
		return fmt.Errorf("phase1 videos.list: %w", err)
	}
	probeEmbedAvailability(ctx, liveMap)
	compAllowed := r.loadCompetitionBroadcasterCountries(ctx, rows)

	var stats auditCounters
	for i := range rows {
		applyBroadcasterFallbackToRow(rows[i].Match, liveMap, compAllowed)
		newPReg, newBReg, ok := applyMatchAuditRow(&rows[i], liveMap, &stats)
		if !ok || r.cfg.dryRun {
			continue
		}
		if err := saveAuditRegionUpdate(ctx, r.pool, rows[i].Match.ID, newPReg, newBReg, rows[i].PrimaryDead, rows[i].BackupDead); err == nil {
			stats.updated++
		}
	}

	r.logger.Info("[PHASE1_AUDIT_COMPLETE]",
		slog.Int("videos_checked", len(allIDs)),
		slog.Int("quota_units_used", calls),
		slog.Int("combined_100_ww", stats.ww100),
		slog.Int("below_100_needing_backup", stats.below100),
		slog.Int("dead_primary_videos", stats.deadPrimary),
		slog.Int("dead_backup_videos", stats.deadBackup),
		slog.Int("db_rows_updated", stats.updated),
	)
	return nil
}
