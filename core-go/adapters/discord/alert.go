package discord

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

const (
	alertColorWarning = 0xF59E0B
	alertColorOK      = 0x22C55E
)

// SendAlert posts a plain pipeline alert embed (daily audit, coverage warnings) to the report channel.
func (c *Client) SendAlert(ctx context.Context, title, description string, warning bool) error {
	color := alertColorOK
	if warning {
		color = alertColorWarning
	}
	body, err := json.Marshal(discordMessagePayload{Embeds: []discordEmbed{{
		Title: title, Description: description, Color: color, Timestamp: time.Now().UTC().Format(time.RFC3339),
	}}})
	if err != nil {
		return fmt.Errorf("marshal discord alert: %w", err)
	}
	endpoint := fmt.Sprintf("%s/channels/%s/messages", c.baseURL, c.channelID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("build discord alert request: %w", err)
	}
	req.Header.Set("Authorization", "Bot "+c.botToken)
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("send discord alert: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("discord alert status %d", resp.StatusCode)
	}
	return nil
}
