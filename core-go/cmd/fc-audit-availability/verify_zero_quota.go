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
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var scorelineRegex = regexp.MustCompile(`\b(\d{1,2})\s*[-:]\s*(\d{1,2})\b`)

type oembedPayload struct {
	Title      string `json:"title"`
	AuthorName string `json:"author_name"`
	AuthorURL  string `json:"author_url"`
}

type zeroQuotaCounters struct {
	totalLinked       int
	oembedOK          int
	oembedEmbedDenied int
	oembedDead        int
	scoreMismatches   int
	durationAnomalies int
	sameBackupDupes   int
	redundantBackups  int
	nullEmbedFields   int
}

func (r *auditRunner) runPhaseVerifyZeroQuota(ctx context.Context, rows []auditMatchRow) error {
	linkedRows := linkedAuditRows(rows, r.cfg.limit)
	counts := zeroQuotaCounters{totalLinked: len(linkedRows)}
	auditZeroQuotaStructuralInvariants(linkedRows, &counts)

	client := &http.Client{Timeout: 10 * time.Second}
	var mu sync.Mutex
	sem := make(chan struct{}, 8)
	var wg sync.WaitGroup
	for _, row := range linkedRows {
		wg.Add(1)
		go func(m domain.Match) {
			defer wg.Done()
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
			case <-ctx.Done():
				return
			}
			verifySingleMatchZeroQuota(ctx, client, m, &counts, &mu, r.logger)
		}(row.Match)
	}
	wg.Wait()

	counts.log(r.logger)
	return nil
}

// linkedAuditRows keeps rows with a primary highlight, capped at limit (0 = no cap).
func linkedAuditRows(rows []auditMatchRow, limit int) []auditMatchRow {
	var linked []auditMatchRow
	for _, row := range rows {
		if row.Match.HighlightVideoID != nil && *row.Match.HighlightVideoID != "" {
			linked = append(linked, row)
		}
	}
	if limit > 0 && len(linked) > limit {
		linked = linked[:limit]
	}
	return linked
}

func (c *zeroQuotaCounters) log(logger *slog.Logger) {
	logger.Info("[VERIFY_ZERO_QUOTA_SUMMARY]",
		slog.Int("quota_units_used", 0),
		slog.Int("total_linked", c.totalLinked),
		slog.Int("oembed_ok", c.oembedOK),
		slog.Int("oembed_embed_denied", c.oembedEmbedDenied),
		slog.Int("oembed_dead_or_private", c.oembedDead),
		slog.Int("score_mismatches", c.scoreMismatches),
		slog.Int("duration_anomalies", c.durationAnomalies),
		slog.Int("same_backup_dupes", c.sameBackupDupes),
		slog.Int("redundant_backups_on_100p", c.redundantBackups),
		slog.Int("null_embed_fields", c.nullEmbedFields),
	)
}

func auditZeroQuotaStructuralInvariants(rows []auditMatchRow, counts *zeroQuotaCounters) {
	for _, row := range rows {
		m := row.Match
		if m.RegionInfo == nil || m.RegionInfo.Embeddable == nil {
			counts.nullEmbedFields++
		}
		if m.RegionInfo != nil && m.RegionInfo.DurationSeconds > 0 {
			if m.RegionInfo.DurationSeconds < 45 || m.RegionInfo.DurationSeconds > 2400 {
				counts.durationAnomalies++
			}
		}
		if m.BackupHighlightVideoID != nil && *m.BackupHighlightVideoID != "" {
			if *m.BackupHighlightVideoID == *m.HighlightVideoID {
				counts.sameBackupDupes++
			}
			isEmb := m.RegionInfo != nil && m.RegionInfo.Embeddable != nil && *m.RegionInfo.Embeddable
			if isEmb && domain.CalculateWorldwideWatchability(m.RegionInfo) >= 99.9 {
				counts.redundantBackups++
			}
		}
	}
}

func verifySingleMatchZeroQuota(
	ctx context.Context,
	client *http.Client,
	m domain.Match,
	counts *zeroQuotaCounters,
	mu *sync.Mutex,
	logger *slog.Logger,
) {
	status, oe := fetchYouTubeOEmbed(ctx, client, *m.HighlightVideoID)
	mu.Lock()
	defer mu.Unlock()
	switch {
	case status == http.StatusOK:
		counts.oembedOK++
		if !titleScoreMatchesMatch(oe.Title, m) {
			counts.scoreMismatches++
			logger.Warn("[ZERO_QUOTA_SCORE_MISMATCH]", slog.Int64("match_id", m.ID), slog.String("title", oe.Title))
		}
	case status == http.StatusUnauthorized || status == http.StatusForbidden:
		counts.oembedEmbedDenied++
	case status == http.StatusNotFound:
		counts.oembedDead++
	}
}

func fetchYouTubeOEmbed(ctx context.Context, client *http.Client, videoID string) (int, oembedPayload) {
	u := fmt.Sprintf("https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=%s&format=json", videoID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return 0, oembedPayload{}
	}
	resp, err := client.Do(req)
	if err != nil {
		return 0, oembedPayload{}
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return resp.StatusCode, oembedPayload{}
	}
	var payload oembedPayload
	_ = json.NewDecoder(resp.Body).Decode(&payload)
	return resp.StatusCode, payload
}

func titleScoreMatchesMatch(title string, m domain.Match) bool {
	if m.HomeScore == nil || m.AwayScore == nil {
		return true
	}
	matches := scorelineRegex.FindAllStringSubmatch(strings.TrimSpace(title), -1)
	if len(matches) == 0 {
		return true
	}
	h, a := *m.HomeScore, *m.AwayScore
	for _, g := range matches {
		left, err1 := strconv.Atoi(g[1])
		right, err2 := strconv.Atoi(g[2])
		if err1 == nil && err2 == nil {
			if (left == h && right == a) || (left == a && right == h) {
				return true
			}
		}
	}
	return false
}
