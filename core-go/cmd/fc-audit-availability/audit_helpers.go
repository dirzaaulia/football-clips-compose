package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type auditCounters struct {
	ww100       int
	below100    int
	deadPrimary int
	deadBackup  int
	updated     int
}

type ytVideosBatchPayload struct {
	Items []struct {
		ID      string `json:"id"`
		Snippet struct {
			ChannelID string `json:"channelId"`
		} `json:"snippet"`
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

func fetchLiveVideosBatch(ctx context.Context, client *http.Client, ytKey string, batch []string, out map[string]liveVideoMeta) error {
	u := fmt.Sprintf("https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status&id=%s&key=%s", strings.Join(batch, ","), ytKey)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return err
	}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("videos.list status %d", resp.StatusCode)
	}
	var payload ytVideosBatchPayload
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return err
	}
	storeLiveVideoItems(payload, out)
	return nil
}

func storeLiveVideoItems(payload ytVideosBatchPayload, out map[string]liveVideoMeta) {
	for _, it := range payload.Items {
		reg := &domain.RegionInfo{
			Allowed: it.ContentDetails.RegionRestriction.Allowed,
			Blocked: it.ContentDetails.RegionRestriction.Blocked,
		}
		out[it.ID] = liveVideoMeta{
			ChannelID:       it.Snippet.ChannelID,
			DurationSeconds: parseDur(it.ContentDetails.Duration),
			Embeddable:      it.Status.Embeddable,
			Allowed:         it.ContentDetails.RegionRestriction.Allowed,
			Blocked:         it.ContentDetails.RegionRestriction.Blocked,
			WatchabilityPct: domain.CalculateWorldwideWatchability(reg),
		}
	}
}

func collectAuditVideoIDs(rows []auditMatchRow) []string {
	seen := make(map[string]struct{}, len(rows)*2)
	var ids []string
	for _, row := range rows {
		ids = appendUniqueVideoID(ids, seen, row.Match.HighlightVideoID)
		ids = appendUniqueVideoID(ids, seen, row.Match.BackupHighlightVideoID)
	}
	return ids
}

func appendUniqueVideoID(ids []string, seen map[string]struct{}, ptr *string) []string {
	if ptr == nil || *ptr == "" {
		return ids
	}
	if _, ok := seen[*ptr]; ok {
		return ids
	}
	seen[*ptr] = struct{}{}
	return append(ids, *ptr)
}

func applyMatchAuditRow(row *auditMatchRow, liveMap map[string]liveVideoMeta, stats *auditCounters) (*domain.RegionInfo, *domain.RegionInfo, bool) {
	m := &row.Match
	if m.HighlightVideoID == nil || *m.HighlightVideoID == "" {
		row.PrimaryDead = true
		return nil, nil, false
	}
	pMeta, pAlive := liveMap[*m.HighlightVideoID]
	var newPReg, newBReg *domain.RegionInfo
	if !pAlive {
		row.PrimaryDead = true
		stats.deadPrimary++
	} else {
		newPReg = mergePrimaryRegion(m.RegionInfo, pMeta)
		m.RegionInfo = newPReg
	}
	if m.BackupHighlightVideoID != nil && *m.BackupHighlightVideoID != "" {
		newBReg = evaluateBackupAuditMeta(row, m, liveMap, stats)
	}
	if pAlive {
		evaluateCombinedWatchability(newPReg, newBReg, stats)
	}
	return newPReg, newBReg, true
}

func mergePrimaryRegion(prev *domain.RegionInfo, meta liveVideoMeta) *domain.RegionInfo {
	base := domain.RegionInfo{}
	if prev != nil {
		base = *prev
	}
	emb := meta.Embeddable
	base.Allowed = meta.Allowed
	base.Blocked = meta.Blocked
	base.Embeddable = &emb
	base.WatchabilityPct = meta.WatchabilityPct
	base.DurationSeconds = meta.DurationSeconds
	return &base
}

func evaluateBackupAuditMeta(row *auditMatchRow, m *domain.Match, liveMap map[string]liveVideoMeta, stats *auditCounters) *domain.RegionInfo {
	bMeta, bAlive := liveMap[*m.BackupHighlightVideoID]
	if !bAlive {
		row.BackupDead = true
		m.BackupRegionInfo = nil
		stats.deadBackup++
		return nil
	}
	emb := bMeta.Embeddable
	bReg := &domain.RegionInfo{
		Allowed: bMeta.Allowed, Blocked: bMeta.Blocked,
		Embeddable:      &emb,
		WatchabilityPct: bMeta.WatchabilityPct, DurationSeconds: bMeta.DurationSeconds,
	}
	m.BackupRegionInfo = bReg
	return bReg
}

func evaluateCombinedWatchability(newPReg, newBReg *domain.RegionInfo, stats *auditCounters) {
	isEmbeddable := newPReg.Embeddable != nil && *newPReg.Embeddable
	if domain.CombinedWatchabilityPct(newPReg, newBReg) >= 99.9 && isEmbeddable {
		stats.ww100++
		return
	}
	stats.below100++
	newPReg.Terminal = false
	newPReg.TargetMarketExhausted = false
	if newPReg.Status == "OPTIMAL_LINKED" {
		newPReg.Status = "LINKED"
	}
}
