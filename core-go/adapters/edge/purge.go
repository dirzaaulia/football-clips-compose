package edge

import (
	"context"
	"io"
	"net/http"
	"strings"
	"time"
)

// PurgeClient dispatches bounded cache invalidations to the configured edge purge endpoint.
type PurgeClient struct {
	endpoint   string
	httpClient *http.Client
}

// NewPurgeClient instantiates the edge cache invalidation client.
func NewPurgeClient(endpoint string) *PurgeClient {
	if strings.TrimSpace(endpoint) == "" {
		endpoint = "https://fc-edge-proxy.dirzaaulia11.workers.dev/api/purge-cache"
	}
	return &PurgeClient{
		endpoint: endpoint,
		httpClient: &http.Client{
			Timeout: 3 * time.Second,
		},
	}
}

// PurgeMatchesCache notifies the edge cache endpoint using caller cancellation context.
func (c *PurgeClient) PurgeMatchesCache(ctx context.Context) {
	if c == nil || c.endpoint == "" {
		return
	}
	reqCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, c.endpoint, strings.NewReader("{}"))
	if err != nil {
		return
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return
	}
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	_ = resp.Body.Close()
}
