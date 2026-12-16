// Package gcpmonitoring reads YouTube Data API quota consumption from Google Cloud Monitoring.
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
)

// MonitoringScope is the read-only OAuth scope required to query time series.
const MonitoringScope = "https://www.googleapis.com/auth/monitoring.read"

const (
	quotaMetricType = "serviceruntime.googleapis.com/quota/rate/net_usage"
	defaultMetric   = "youtube.googleapis.com/default"
	searchMetric    = "youtube.googleapis.com/search_list"
)

// TokenSource yields OAuth bearer tokens and the GCP project the credentials belong to.
type TokenSource interface {
	GetAccessToken(ctx context.Context) (string, error)
	ProjectID() string
}

// QuotaUsage is the quota Google has recorded for the YouTube Data API since a point in time.
type QuotaUsage struct {
	DefaultUnits int // youtube.googleapis.com/default: the 60k/day units bucket
	SearchCalls  int // youtube.googleapis.com/search_list: a separate per-request daily bucket
}

// Units returns consumption of the default units bucket. search.list is metered separately by Google
// (its own daily limit), so its calls are not added to this figure.
func (u QuotaUsage) Units() int { return u.DefaultUnits }

// QuotaReader queries Cloud Monitoring for YouTube quota consumption.
type QuotaReader struct {
	tokens      TokenSource
	limitTokens TokenSource
	http        *http.Client
	endpoint    string
}

// WithLimitTokens enables reading effective daily limits through the Service Usage API.
func (r *QuotaReader) WithLimitTokens(t TokenSource) *QuotaReader {
	r.limitTokens = t
	return r
}

// NewQuotaReader builds a reader using the given service-account token source.
func NewQuotaReader(tokens TokenSource) *QuotaReader {
	return &QuotaReader{tokens: tokens, http: &http.Client{Timeout: 15 * time.Second}, endpoint: "https://monitoring.googleapis.com"}
}

type timeSeriesResponse struct {
	TimeSeries []struct {
		Metric struct {
			Labels map[string]string `json:"labels"`
		} `json:"metric"`
		Points []struct {
			Value struct {
				Int64Value string `json:"int64Value"`
			} `json:"value"`
		} `json:"points"`
	} `json:"timeSeries"`
}

// FetchYouTubeQuota sums recorded YouTube quota consumption from since until now.
func (r *QuotaReader) FetchYouTubeQuota(ctx context.Context, since time.Time) (QuotaUsage, error) {
	token, err := r.tokens.GetAccessToken(ctx)
	if err != nil {
		return QuotaUsage{}, fmt.Errorf("monitoring token: %w", err)
	}
	q := url.Values{}
	q.Set("filter", fmt.Sprintf(`metric.type="%s" AND resource.labels.service="youtube.googleapis.com"`, quotaMetricType))
	q.Set("interval.startTime", since.UTC().Format(time.RFC3339))
	q.Set("interval.endTime", time.Now().UTC().Format(time.RFC3339))
	q.Set("aggregation.alignmentPeriod", "3600s")
	q.Set("aggregation.perSeriesAligner", "ALIGN_SUM")
	endpoint := fmt.Sprintf("%s/v3/projects/%s/timeSeries?%s", r.endpoint, url.PathEscape(r.tokens.ProjectID()), q.Encode())
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return QuotaUsage{}, fmt.Errorf("build monitoring request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := r.http.Do(req)
	if err != nil {
		return QuotaUsage{}, fmt.Errorf("query monitoring: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return QuotaUsage{}, fmt.Errorf("read monitoring response: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return QuotaUsage{}, fmt.Errorf("monitoring status %d", resp.StatusCode)
	}
	return ParseQuotaUsage(body)
}

// ParseQuotaUsage totals time-series points per YouTube quota metric.
func ParseQuotaUsage(body []byte) (QuotaUsage, error) {
	var payload timeSeriesResponse
	if err := json.Unmarshal(body, &payload); err != nil {
		return QuotaUsage{}, fmt.Errorf("decode monitoring response: %w", err)
	}
	var usage QuotaUsage
	for _, series := range payload.TimeSeries {
		total := 0
		for _, p := range series.Points {
			n, err := strconv.Atoi(p.Value.Int64Value)
			if err != nil {
				return QuotaUsage{}, fmt.Errorf("parse monitoring point %q: %w", p.Value.Int64Value, err)
			}
			total += n
		}
		switch series.Metric.Labels["quota_metric"] {
		case defaultMetric:
			usage.DefaultUnits += total
		case searchMetric:
			usage.SearchCalls += total
		}
	}
	return usage, nil
}

// FetchYouTubeQuotaUnits returns total quota units consumed since the given instant.
func (r *QuotaReader) FetchYouTubeQuotaUnits(ctx context.Context, since time.Time) (int, error) {
	usage, err := r.FetchYouTubeQuota(ctx, since)
	if err != nil {
		return 0, err
	}
	return usage.Units(), nil
}
