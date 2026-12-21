package fcm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
)

func (c *Client) releaseDedupKey(key string) {
	c.dedupMu.Lock()
	delete(c.sentKeys, key)
	c.dedupMu.Unlock()
}

// UnsubscribeTokenFromTopic removes a client FCM token from an FCM topic via IID batchRemove.
func (c *Client) UnsubscribeTokenFromTopic(ctx context.Context, fcmToken, topic string) error {
	if c.tokenProvider == nil || strings.TrimSpace(fcmToken) == "" || strings.TrimSpace(topic) == "" {
		return nil
	}
	tok, err := c.tokenProvider.GetAccessToken(ctx)
	if err != nil {
		return fmt.Errorf("get access token for iid remove: %w", err)
	}
	body, _ := json.Marshal(map[string]any{
		"to":                  "/topics/" + strings.TrimPrefix(topic, "/topics/"),
		"registration_tokens": []string{strings.TrimSpace(fcmToken)},
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://iid.googleapis.com/iid/v1:batchRemove", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	req.Header.Set("access_token_auth", "true")
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("iid batchRemove: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("iid batchRemove status %d", resp.StatusCode)
	}
	return nil
}
