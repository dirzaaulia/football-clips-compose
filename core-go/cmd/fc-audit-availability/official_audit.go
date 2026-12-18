package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/gemini"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

type snippetMeta struct {
	ChannelID    string
	ChannelTitle string
}

type ytSnippetBatchPayload struct {
	Items []struct {
		ID      string `json:"id"`
		Snippet struct {
			ChannelID    string `json:"channelId"`
			ChannelTitle string `json:"channelTitle"`
		} `json:"snippet"`
	} `json:"items"`
}

func fetchVideoSnippetsMap(ctx context.Context, ytKey string, ids []string) (map[string]snippetMeta, int, error) {
	client := &http.Client{Timeout: 20 * time.Second}
	out := make(map[string]snippetMeta, len(ids))
	calls := 0
	for start := 0; start < len(ids); start += 50 {
		end := min(start+50, len(ids))
		calls++
		u := fmt.Sprintf("https://www.googleapis.com/youtube/v3/videos?part=snippet&id=%s&key=%s", strings.Join(ids[start:end], ","), ytKey)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
		if err != nil {
			return out, calls, err
		}
		resp, err := client.Do(req)
		if err != nil {
			return out, calls, err
		}
		if resp.StatusCode != http.StatusOK {
			_ = resp.Body.Close()
			return out, calls, fmt.Errorf("videos.list snippet status %d", resp.StatusCode)
		}
		var payload ytSnippetBatchPayload
		err = json.NewDecoder(resp.Body).Decode(&payload)
		_ = resp.Body.Close()
		if err != nil {
			return out, calls, err
		}
		for _, it := range payload.Items {
			out[it.ID] = snippetMeta{ChannelID: it.Snippet.ChannelID, ChannelTitle: it.Snippet.ChannelTitle}
		}
	}
	return out, calls, nil
}

func (r *auditRunner) runPhaseOfficialAudit(ctx context.Context, rows []auditMatchRow) error {
	whitelist, err := r.repo.GetAllOfficialChannelIDs(ctx)
	if err != nil || len(whitelist) == 0 {
		return fmt.Errorf("official whitelist unavailable: %w", err)
	}
	r.ytClient.RequireOfficialWhitelist(true)
	r.ytClient.SetOfficialChannels(whitelist)

	allIDs := collectAuditVideoIDs(rows)
	snippets, calls, err := fetchVideoSnippetsMap(ctx, r.ytKey, allIDs)
	if err != nil {
		return fmt.Errorf("official-audit snippets: %w", err)
	}
	r.logger.Info("[OFFICIAL_AUDIT_SNIPPETS]", slog.Int("videos", len(allIDs)), slog.Int("quota_calls", calls))

	resyncUC := usecases.NewFindHighlightUseCase(r.ytClient, r.aiClient, r.repo, r.logger, true).WithVerifier(gemini.NewVerifier(os.Getenv("GEMINI_API_KEY"), os.Getenv("GEMINI_VIDEO_MODEL"), 200), r.repo)
	var purgedPrimary, purgedBackup, resynced int
	for _, row := range rows {
		p, b, l := r.auditSingleMatch(ctx, row, snippets, whitelist, resyncUC)
		purgedPrimary += p
		purgedBackup += b
		resynced += l
	}
	r.logger.Info("[OFFICIAL_AUDIT_DONE]", slog.Int("purged_primary", purgedPrimary), slog.Int("purged_backup", purgedBackup), slog.Int("resynced", resynced))
	return nil
}

func (r *auditRunner) auditSingleMatch(
	ctx context.Context,
	row auditMatchRow,
	snippets map[string]snippetMeta,
	whitelist map[string]int,
	resyncUC *usecases.FindHighlightUseCase,
) (int, int, int) {
	pBad, pCh := isUnofficialVideo(row.Match.HighlightVideoID, snippets, whitelist)
	bBad, bCh := isUnofficialVideo(row.Match.BackupHighlightVideoID, snippets, whitelist)
	if !pBad && !bBad {
		return 0, 0, 0
	}
	var excluded []string
	var pCount, bCount, lCount int
	if pBad && row.Match.HighlightVideoID != nil {
		pCount = 1
		excluded = append(excluded, *row.Match.HighlightVideoID)
		r.logger.Warn("[UNOFFICIAL_PURGED]", slog.Int64("match_id", row.Match.ID), slog.String("slot", "primary"), slog.String("video_id", *row.Match.HighlightVideoID), slog.String("channel_id", pCh.ChannelID), slog.String("channel_title", pCh.ChannelTitle))
	}
	if bBad && row.Match.BackupHighlightVideoID != nil {
		bCount = 1
		excluded = append(excluded, *row.Match.BackupHighlightVideoID)
		r.logger.Warn("[UNOFFICIAL_PURGED]", slog.Int64("match_id", row.Match.ID), slog.String("slot", "backup"), slog.String("video_id", *row.Match.BackupHighlightVideoID), slog.String("channel_id", bCh.ChannelID), slog.String("channel_title", bCh.ChannelTitle))
	}
	if r.cfg.dryRun {
		return pCount, bCount, 0
	}
	_ = r.repo.ClearDeadMatchVideos(ctx, row.Match.ID, pBad, bBad)
	if pBad && r.ytClient.GetQuotaUsed() < r.cfg.quotaBudget {
		if tr, rErr := resyncUC.ResyncMatch(ctx, row.Match, excluded); rErr == nil && tr != nil && tr.Outcome == "LINKED" {
			lCount = 1
		}
	}
	return pCount, bCount, lCount
}

func isUnofficialVideo(vidPtr *string, snippets map[string]snippetMeta, whitelist map[string]int) (bool, snippetMeta) {
	if vidPtr == nil || *vidPtr == "" {
		return false, snippetMeta{}
	}
	meta, exists := snippets[*vidPtr]
	if !exists || meta.ChannelID == "" {
		return true, meta
	}
	_, allowed := whitelist[meta.ChannelID]
	return !allowed, meta
}
