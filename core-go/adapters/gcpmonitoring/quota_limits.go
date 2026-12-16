package gcpmonitoring

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// ServiceUsageScope is the read-only scope used to read the project's effective quota limits.
const ServiceUsageScope = "https://www.googleapis.com/auth/cloud-platform.read-only"

type quotaLimitsResponse struct {
	Metrics []struct {
		Metric              string `json:"metric"`
		ConsumerQuotaLimits []struct {
			Unit         string `json:"unit"`
			QuotaBuckets []struct {
				EffectiveLimit string `json:"effectiveLimit"`
			} `json:"quotaBuckets"`
		} `json:"consumerQuotaLimits"`
	} `json:"metrics"`
}

// ParseDailyLimits extracts the per-project daily limits for the default and search buckets.
func ParseDailyLimits(body []byte) (units, searches int, err error) {
	var payload quotaLimitsResponse
	if err = json.Unmarshal(body, &payload); err != nil {
		return 0, 0, fmt.Errorf("decode quota limits: %w", err)
	}
	for _, m := range payload.Metrics {
		for _, l := range m.ConsumerQuotaLimits {
			if l.Unit != "1/d/{project}" || len(l.QuotaBuckets) == 0 {
				continue
			}
			n, perr := strconv.Atoi(l.QuotaBuckets[0].EffectiveLimit)
			if perr != nil {
				continue
			}
			switch m.Metric {
			case defaultMetric:
				units = n
			case searchMetric:
				searches = n
			}
		}
	}
	return units, searches, nil
}

// FetchSnapshot returns Google's usage and daily limits; limits stay zero if they cannot be read.
func (r *QuotaReader) FetchSnapshot(ctx context.Context, since time.Time) (domain.QuotaSnapshot, error) {
	usage, err := r.FetchYouTubeQuota(ctx, since)
	if err != nil {
		return domain.QuotaSnapshot{}, err
	}
	snap := domain.QuotaSnapshot{Units: usage.Units(), Searches: usage.SearchCalls}
	if r.limitTokens != nil {
		if body, lerr := r.getJSON(ctx, r.limitTokens, r.limitsURL()); lerr == nil {
			snap.UnitsLimit, snap.SearchLimit, _ = ParseDailyLimits(body)
		}
	}
	return snap, nil
}

func (r *QuotaReader) limitsURL() string {
	return fmt.Sprintf("https://serviceusage.googleapis.com/v1beta1/projects/%s/services/youtube.googleapis.com/consumerQuotaMetrics",
		url.PathEscape(r.tokens.ProjectID()))
}

func (r *QuotaReader) getJSON(ctx context.Context, tokens TokenSource, endpoint string) ([]byte, error) {
	token, err := tokens.GetAccessToken(ctx)
	if err != nil {
		return nil, fmt.Errorf("token: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("build request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := r.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("request: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("status %d", resp.StatusCode)
	}
	return io.ReadAll(io.LimitReader(resp.Body, 4<<20))
}
