package fcm

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const dataAPIScope = "https://www.googleapis.com/auth/cloud-platform"

// DataClient reads daily aggregated delivery stats from the FCM Data API (Android only).
type DataClient struct {
	tp    *TokenProvider
	appID string
	http  *http.Client
}

func NewDataClient(tp *TokenProvider, appID string) *DataClient {
	return &DataClient{tp: tp.WithScope(dataAPIScope), appID: appID, http: &http.Client{Timeout: 20 * time.Second}}
}

type deliveryResponse struct {
	AndroidDeliveryData []struct {
		Date struct {
			Year, Month, Day int
		} `json:"date"`
		Data struct {
			Accepted string             `json:"countMessagesAccepted"`
			Outcome  map[string]float64 `json:"messageOutcomePercents"`
			Perf     map[string]float64 `json:"deliveryPerformancePercents"`
		} `json:"data"`
	} `json:"androidDeliveryData"`
}

// FetchDeliveryData returns the available daily aggregates.
func (c *DataClient) FetchDeliveryData(ctx context.Context) ([]domain.FCMDeliveryDay, error) {
	tok, err := c.tp.GetAccessToken(ctx)
	if err != nil {
		return nil, fmt.Errorf("fcm data token: %w", err)
	}
	endpoint := fmt.Sprintf("https://fcmdata.googleapis.com/v1beta1/projects/%s/androidApps/%s/deliveryData",
		url.PathEscape(c.tp.ProjectID()), url.PathEscape(c.appID))
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fcm data request: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("fcm data status %d: %s", resp.StatusCode, string(body))
	}
	return parseDeliveryData(body, c.appID)
}

func parseDeliveryData(body []byte, appID string) ([]domain.FCMDeliveryDay, error) {
	var res deliveryResponse
	if err := json.Unmarshal(body, &res); err != nil {
		return nil, fmt.Errorf("decode fcm data: %w", err)
	}
	days := make([]domain.FCMDeliveryDay, 0, len(res.AndroidDeliveryData))
	for _, e := range res.AndroidDeliveryData {
		var accepted int64
		_, _ = fmt.Sscan(e.Data.Accepted, &accepted)
		days = append(days, domain.FCMDeliveryDay{
			Day:          time.Date(e.Date.Year, time.Month(e.Date.Month), e.Date.Day, 0, 0, 0, 0, time.UTC),
			AppID:        appID,
			Accepted:     accepted,
			DeliveredPct: normalizePercent(e.Data.Outcome["delivered"]),
			DelayedPct:   normalizePercent(sumPrefix(e.Data.Perf, "delayed")),
			DroppedPct:   normalizePercent(sumPrefix(e.Data.Outcome, "dropped")),
		})
	}
	return days, nil
}

func normalizePercent(v float64) float64 {
	if v > 0 && v <= 1.0 {
		return v * 100.0
	}
	return v
}

func sumPrefix(m map[string]float64, prefix string) float64 {
	var total float64
	for k, v := range m {
		if strings.HasPrefix(k, prefix) {
			total += v
		}
	}
	return total
}
