package aigw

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
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

var _ ports.EditorialSynthesizer = (*Client)(nil)

type chatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type responseFormatSpec struct {
	Type string `json:"type"`
}

type chatCompletionReq struct {
	Model          string              `json:"model"`
	MaxTokens      int                 `json:"max_tokens,omitempty"`
	ResponseFormat *responseFormatSpec `json:"response_format,omitempty"`
	Messages       []chatMessage       `json:"messages"`
}

type chatCompletionResp struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

type generatedArticleJSON struct {
	Title                string   `json:"title"`
	Subtitle             string   `json:"subtitle"`
	Category             string   `json:"category"`
	Tags                 []string `json:"tags"`
	Excerpt              string   `json:"excerpt"`
	Content              []string `json:"content"`
	KeyTacticalTakeaways []string `json:"key_tactical_takeaways"`
}

// SynthesizeTacticalArticle generates an 850+ word tactical dossier for a finished match.
func (c *Client) SynthesizeTacticalArticle(
	ctx context.Context,
	match domain.Match,
) (*domain.EditorialArticle, error) {
	if c.IsCircuitOpen() {
		return nil, fmt.Errorf("ai gateway circuit breaker is open")
	}

	raw, err := c.callEditorialGateway(ctx, buildEditorialPrompt(match))
	if err != nil {
		c.recordFailure()
		return nil, fmt.Errorf("editorial gateway request failed: %w", err)
	}
	c.recordSuccess()

	parsed, err := parseGeneratedArticleJSON(raw)
	if err != nil {
		return nil, fmt.Errorf("failed to parse editorial json: %w", err)
	}

	return buildEditorialEntity(match, parsed), nil
}

func buildEditorialEntity(match domain.Match, parsed *generatedArticleJSON) *domain.EditorialArticle {
	now := time.Now().UTC()
	category := strings.TrimSpace(parsed.Category)
	if category == "" {
		category = match.CompetitionName
	}
	return &domain.EditorialArticle{
		Slug:                 domain.BuildEditorialSlug(match),
		Title:                parsed.Title,
		Subtitle:             parsed.Subtitle,
		AuthorName:           "Dirza Aulia",
		AuthorRole:           "Lead Tactical Analyst & Football Editor",
		AuthorAvatar:         "/app_icon.png",
		AuthorBio:            "Software architect and tactical football analyst specializing in European spatial metrics, Zone 14 progression, and Expected Goals modeling.",
		PublishedAt:          now,
		UpdatedAt:            now,
		ReadTime:             "8 min read",
		Category:             category,
		Tags:                 parsed.Tags,
		Excerpt:              parsed.Excerpt,
		HeroImage:            "/app_icon.png",
		Content:              parsed.Content,
		KeyTacticalTakeaways: parsed.KeyTacticalTakeaways,
		RelatedLeague:        match.CompetitionName,
		Status:               "published",
		Source:               "ai_tactical_lab",
	}
}

func scoreValue(score *int) int {
	if score == nil {
		return 0
	}
	return *score
}

func buildEditorialPrompt(match domain.Match) string {
	return fmt.Sprintf(
		"Write an original 900-1100 word football tactical analysis dossier in English for %s vs %s (%s, final score %d-%d). "+
			"Return ONLY valid JSON with keys: title, subtitle, category, tags (array of 5 strings), excerpt, "+
			"content (array of 10-14 strings including '## ' section headings covering Spatial Geometry, Pressing & Transitions, Rest-Defense, and Tactical Countermeasures), "+
			"and key_tactical_takeaways (array of 4 strings). Zero emojis.",
		match.HomeTeamName, match.AwayTeamName, match.CompetitionName,
		scoreValue(match.HomeScore), scoreValue(match.AwayScore),
	)
}

func (c *Client) callEditorialGateway(ctx context.Context, prompt string) (string, error) {
	reqBody, err := json.Marshal(chatCompletionReq{
		Model:     "auto",
		MaxTokens: 8000,
		Messages: []chatMessage{
			{Role: "system", Content: "You are an elite UEFA-licensed tactical football analyst. Always respond with strict JSON only."},
			{Role: "user", Content: prompt},
		},
	})
	if err != nil {
		return "", fmt.Errorf("marshal editorial request: %w", err)
	}

	url := fmt.Sprintf("%s/v1/chat/completions", c.gatewayURL)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(reqBody))
	if err != nil {
		return "", fmt.Errorf("create editorial request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	if c.authToken != "" {
		req.Header.Set("Authorization", "Bearer "+c.authToken)
	}

	resp, err := c.articleHTTPClient().Do(req)
	if err != nil {
		return "", err
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("status %d", resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return "", fmt.Errorf("read editorial response: %w", err)
	}
	var out chatCompletionResp
	if err := json.Unmarshal(body, &out); err != nil || len(out.Choices) == 0 {
		return "", fmt.Errorf("invalid completion payload")
	}
	return out.Choices[0].Message.Content, nil
}

func (c *Client) articleHTTPClient() *http.Client {
	if c.articleClient != nil {
		return c.articleClient
	}
	return &http.Client{Timeout: 180 * time.Second}
}

func parseGeneratedArticleJSON(raw string) (*generatedArticleJSON, error) {
	cleaned := stripMarkdownJSONFence(raw)
	var parsed generatedArticleJSON
	if err := json.Unmarshal([]byte(cleaned), &parsed); err != nil {
		return nil, err
	}
	return &parsed, nil
}

func stripMarkdownJSONFence(raw string) string {
	cleaned := strings.TrimSpace(raw)
	cleaned = strings.TrimPrefix(cleaned, "```json")
	cleaned = strings.TrimPrefix(cleaned, "```")
	cleaned = strings.TrimSuffix(cleaned, "```")
	return strings.TrimSpace(cleaned)
}
