package websub

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const (
	defaultHubURL      = "https://pubsubhubbub.appspot.com/subscribe"
	defaultCallbackURL = "https://api.fc.dirzaaulia.com/websub"
)

// Renewer subscribes and renews YouTube WebSub leases via PubSubHubbub.
type Renewer struct {
	hubURL      string
	callbackURL string
	secret      string
	httpClient  *http.Client
}

// NewRenewer creates a WebSub lease renewer.
func NewRenewer(callbackURL, secret string) *Renewer {
	if strings.TrimSpace(callbackURL) == "" {
		callbackURL = defaultCallbackURL
	}
	return &Renewer{
		hubURL:      defaultHubURL,
		callbackURL: strings.TrimSpace(callbackURL),
		secret:      strings.TrimSpace(secret),
		httpClient:  &http.Client{Timeout: 10 * time.Second},
	}
}

// RenewChannels posts subscribe requests for official YouTube channel IDs.
// Individual channel failures are logged/collected without aborting the remaining batch.
func (r *Renewer) RenewChannels(ctx context.Context, channelIDs []string) (int, error) {
	renewed, failed := 0, 0
	var firstErr error
	for _, cid := range channelIDs {
		if ctx.Err() != nil {
			return renewed, ctx.Err()
		}
		cid = strings.TrimSpace(cid)
		if cid == "" {
			continue
		}
		if err := r.subscribeOne(ctx, cid); err != nil {
			failed++
			if firstErr == nil {
				firstErr = err
			}
			continue
		}
		renewed++
	}
	if failed > 0 {
		return renewed, fmt.Errorf("%d/%d websub renewals failed (first: %w)", failed, renewed+failed, firstErr)
	}
	return renewed, nil
}

func (r *Renewer) subscribeOne(ctx context.Context, channelID string) error {
	form := url.Values{}
	form.Set("hub.callback", r.callbackURL)
	form.Set("hub.mode", "subscribe")
	form.Set("hub.topic", "https://www.youtube.com/xml/feeds/videos.xml?channel_id="+channelID)
	form.Set("hub.verify", "async")
	form.Set("hub.lease_seconds", "432000")
	if r.secret != "" {
		form.Set("hub.secret", r.secret)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, r.hubURL, strings.NewReader(form.Encode()))
	if err != nil {
		return fmt.Errorf("create websub renew req: %w", err)
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := r.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("execute websub renew %s: %w", channelID, err)
	}
	defer func() { _ = resp.Body.Close() }()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode != http.StatusAccepted && resp.StatusCode != http.StatusNoContent && resp.StatusCode != http.StatusOK {
		return fmt.Errorf("websub hub status %d for %s", resp.StatusCode, channelID)
	}
	return nil
}
