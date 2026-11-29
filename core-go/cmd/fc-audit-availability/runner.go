package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

type auditConfig struct {
	phase       string
	season      string
	quotaBudget int
	limit       int
	dryRun      bool
	force       bool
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
	DurationSeconds int
	Embeddable      bool
	Allowed         []string
	Blocked         []string
	WatchabilityPct float64
}

var durRx = regexp.MustCompile(`PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?`)

func parseDur(iso string) int {
	m := durRx.FindStringSubmatch(iso)
	if len(m) == 0 {
		return 0
	}
	h, _ := strconv.Atoi(m[1])
	min, _ := strconv.Atoi(m[2])
	s, _ := strconv.Atoi(m[3])
	return h*3600 + min*60 + s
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
		end := start + 50
		if end > len(ids) {
			end = len(ids)
		}
		batch := ids[start:end]
		u := fmt.Sprintf("https://www.googleapis.com/youtube/v3/videos?part=contentDetails,status&id=%s&key=%s", strings.Join(batch, ","), r.ytKey)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return out, calls, err
		}
		resp, err := httpClient.Do(req)
		if err != nil {
			return out, calls, err
		}
		calls++
		if resp.StatusCode != http.StatusOK {
			resp.Body.Close()
			return out, calls, fmt.Errorf("videos.list status %d", resp.StatusCode)
		}
		var payload struct {
			Items []struct {
				ID             string `json:"id"`
				ContentDetails struct {
					Duration          string `json:"duration"`
					RegionRestriction struct {
						Allowed []string `json:"allowed"`
						Blocked []string `json:"blocked"`
					} `json:"regionRestriction"`
				} `json:"contentDetails"`
				Status struct {
					Embeddable bool `json:"embeddable"`
				} `json:"status"`
			} `json:"items"`
		}
		err = json.NewDecoder(resp.Body).Decode(&payload)
		resp.Body.Close()
		if err != nil {
			return out, calls, err
		}
		for _, it := range payload.Items {
			reg := &domain.RegionInfo{
				Allowed: it.ContentDetails.RegionRestriction.Allowed,
				Blocked: it.ContentDetails.RegionRestriction.Blocked,
			}
			out[it.ID] = liveVideoMeta{
				DurationSeconds: parseDur(it.ContentDetails.Duration),
				Embeddable:      it.Status.Embeddable,
				Allowed:         it.ContentDetails.RegionRestriction.Allowed,
				Blocked:         it.ContentDetails.RegionRestriction.Blocked,
				WatchabilityPct: domain.CalculateWorldwideWatchability(reg),
			}
		}
	}
	return out, calls, nil
}

func (r *auditRunner) runPhase1Audit(ctx context.Context, rows []auditMatchRow) error {
	seen := make(map[string]struct{}, len(rows)*2)
	var allIDs []string
	for _, row := range rows {
		if row.Match.HighlightVideoID != nil && *row.Match.HighlightVideoID != "" {
			if _, ok := seen[*row.Match.HighlightVideoID]; !ok {
				seen[*row.Match.HighlightVideoID] = struct{}{}
				allIDs = append(allIDs, *row.Match.HighlightVideoID)
			}
		}
		if row.Match.BackupHighlightVideoID != nil && *row.Match.BackupHighlightVideoID != "" {
			if _, ok := seen[*row.Match.BackupHighlightVideoID]; !ok {
				seen[*row.Match.BackupHighlightVideoID] = struct{}{}
				allIDs = append(allIDs, *row.Match.BackupHighlightVideoID)
			}
		}
	}

	liveMap, calls, err := r.fetchLiveVideosMap(ctx, allIDs)
	if err != nil {
		return fmt.Errorf("phase1 videos.list: %w", err)
	}

	var ww100, below100, deadPrimary, deadBackup, updated int
	for i := range rows {
		m := &rows[i].Match
		pID := *m.HighlightVideoID
		pMeta, pAlive := liveMap[pID]

		var newPReg, newBReg *domain.RegionInfo
		if !pAlive {
			rows[i].PrimaryDead = true
			deadPrimary++
		} else {
			base := domain.RegionInfo{}
			if m.RegionInfo != nil {
				base = *m.RegionInfo
			}
			base.Allowed = pMeta.Allowed
			base.Blocked = pMeta.Blocked
			base.WatchabilityPct = pMeta.WatchabilityPct
			base.DurationSeconds = pMeta.DurationSeconds
			newPReg = &base
			m.RegionInfo = newPReg
		}

		if m.BackupHighlightVideoID != nil && *m.BackupHighlightVideoID != "" {
			bMeta, bAlive := liveMap[*m.BackupHighlightVideoID]
			if !bAlive {
				rows[i].BackupDead = true
				m.BackupRegionInfo = nil
				deadBackup++
			} else {
				bReg := &domain.RegionInfo{
					Allowed:         bMeta.Allowed,
					Blocked:         bMeta.Blocked,
					WatchabilityPct: bMeta.WatchabilityPct,
					DurationSeconds: bMeta.DurationSeconds,
				}
				newBReg = bReg
				m.BackupRegionInfo = bReg
			}
		}

		if pAlive {
			combined := domain.CombinedWatchabilityPct(newPReg, newBReg)
			if combined < 99.9 {
				below100++
				newPReg.Terminal = false
				newPReg.TargetMarketExhausted = false
				if newPReg.Status == "OPTIMAL_LINKED" {
					newPReg.Status = "LINKED"
				}
			} else {
				ww100++
			}
		}

		if !r.cfg.dryRun {
			if err := saveAuditRegionUpdate(ctx, r.pool, m.ID, newPReg, newBReg, rows[i].PrimaryDead, rows[i].BackupDead); err == nil {
				updated++
			}
		}
	}

	r.logger.Info("[PHASE1_AUDIT_COMPLETE]",
		slog.Int("videos_checked", len(allIDs)),
		slog.Int("quota_units_used", calls),
		slog.Int("combined_100_ww", ww100),
		slog.Int("below_100_needing_backup", below100),
		slog.Int("dead_primary_videos", deadPrimary),
		slog.Int("dead_backup_videos", deadBackup),
		slog.Int("db_rows_updated", updated),
	)
	return nil
}
