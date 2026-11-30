package discord

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

const defaultDiscordAPIBase = "https://discord.com/api/v10"

// Client communicates with the Discord REST API for highlight report alerts and interaction follow-ups.
type Client struct {
	botToken   string
	channelID  string
	baseURL    string
	httpClient *http.Client
}

// NewClient creates a Discord Bot REST client. Returns nil if credentials are not configured.
func NewClient(botToken, channelID string) *Client {
	if strings.TrimSpace(botToken) == "" || strings.TrimSpace(channelID) == "" {
		return nil
	}
	return &Client{
		botToken:   strings.TrimSpace(botToken),
		channelID:  strings.TrimSpace(channelID),
		baseURL:    defaultDiscordAPIBase,
		httpClient: &http.Client{Timeout: 10 * time.Second},
	}
}

// WithBaseURL overrides the Discord API base URL (used in unit tests).
func (c *Client) WithBaseURL(url string) *Client {
	c.baseURL = strings.TrimRight(url, "/")
	return c
}

type discordMessagePayload struct {
	Embeds     []discordEmbed     `json:"embeds,omitempty"`
	Components []discordActionRow `json:"components,omitempty"`
}

type discordEmbed struct {
	Title       string              `json:"title"`
	Description string              `json:"description,omitempty"`
	Color       int                 `json:"color"`
	Fields      []discordEmbedField `json:"fields,omitempty"`
	Timestamp   string              `json:"timestamp,omitempty"`
}

type discordEmbedField struct {
	Name   string `json:"name"`
	Value  string `json:"value"`
	Inline bool   `json:"inline,omitempty"`
}

type discordActionRow struct {
	Type       int             `json:"type"`
	Components []discordButton `json:"components"`
}

type discordButton struct {
	Type     int    `json:"type"`
	Style    int    `json:"style"`
	Label    string `json:"label"`
	CustomID string `json:"custom_id"`
}

// SendHighlightReport posts a rich embed with Re-Sync and Dismiss buttons to the configured channel.
func (c *Client) SendHighlightReport(ctx context.Context, report domain.HighlightReport) (string, error) {
	payload := buildReportMessagePayload(report)
	body, err := json.Marshal(payload)
	if err != nil {
		return "", fmt.Errorf("marshal discord payload: %w", err)
	}

	endpoint := fmt.Sprintf("%s/channels/%s/messages", c.baseURL, c.channelID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return "", fmt.Errorf("build discord request: %w", err)
	}
	req.Header.Set("Authorization", "Bot "+c.botToken)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("send discord message: %w", err)
	}
	defer resp.Body.Close()

	respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("discord api %d: %s", resp.StatusCode, string(respBytes))
	}

	var parsed struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", fmt.Errorf("decode discord response: %w", err)
	}
	return parsed.ID, nil
}

// EditInteractionResponse updates the original deferred interaction response with the final result.
func (c *Client) EditInteractionResponse(ctx context.Context, appID, token, content string) error {
	payload := map[string]string{"content": content}
	body, err := json.Marshal(payload)
	if err != nil {
		return fmt.Errorf("marshal interaction followup: %w", err)
	}

	endpoint := fmt.Sprintf("%s/webhooks/%s/%s/messages/@original", c.baseURL, appID, token)
	req, err := http.NewRequestWithContext(ctx, http.MethodPatch, endpoint, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("build followup request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("send interaction followup: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		respBytes, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		return fmt.Errorf("discord followup %d: %s", resp.StatusCode, string(respBytes))
	}
	return nil
}

func buildReportMessagePayload(report domain.HighlightReport) discordMessagePayload {
	matchTitle := fmt.Sprintf("%s vs %s", report.HomeTeamName, report.AwayTeamName)
	if strings.TrimSpace(report.HomeTeamName) == "" && strings.TrimSpace(report.AwayTeamName) == "" {
		matchTitle = fmt.Sprintf("Match #%d", report.MatchID)
	}
	videoLink := fmt.Sprintf("https://youtu.be/%s", report.ReportedVideoID)
	fields := []discordEmbedField{
		{Name: "Competition", Value: nonEmpty(report.CompetitionName, "Unknown"), Inline: true},
		{Name: "Reason", Value: formatReason(report.Reason), Inline: true},
		{Name: "Match ID", Value: fmt.Sprintf("`%d`", report.MatchID), Inline: true},
		{Name: "Reported Video", Value: fmt.Sprintf("[%s](%s)", report.ReportedVideoID, videoLink), Inline: false},
	}
	if strings.TrimSpace(report.Note) != "" {
		fields = append(fields, discordEmbedField{Name: "User Note", Value: report.Note, Inline: false})
	}

	return discordMessagePayload{
		Embeds: []discordEmbed{{
			Title:     fmt.Sprintf("Highlight Report #%d — %s", report.ID, matchTitle),
			Color:     0xDFFF00, // Volt Lime brand accent
			Fields:    fields,
			Timestamp: report.CreatedAt.UTC().Format(time.RFC3339),
		}},
		Components: []discordActionRow{{
			Type: 1,
			Components: []discordButton{
				{
					Type:     2,
					Style:    4, // Danger / prominent action
					Label:    "Re-Sync Highlight",
					CustomID: fmt.Sprintf("resync:%d:%d:%s", report.ID, report.MatchID, report.ReportedVideoID),
				},
				{
					Type:     2,
					Style:    2, // Secondary
					Label:    "Dismiss",
					CustomID: fmt.Sprintf("dismiss:%d", report.ID),
				},
			},
		}},
	}
}

func formatReason(reason string) string {
	switch reason {
	case "wrong_match":
		return "Wrong Match"
	case "geo_blocked":
		return "Geo-Blocked / Unavailable"
	case "not_highlights":
		return "Not Official Highlights"
	case "poor_quality":
		return "Audio / Video Issue"
	default:
		return nonEmpty(reason, "Other")
	}
}

func nonEmpty(val, fallback string) string {
	if strings.TrimSpace(val) == "" {
		return fallback
	}
	return val
}
