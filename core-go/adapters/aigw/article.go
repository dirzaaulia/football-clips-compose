package aigw

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

var _ ports.EditorialSynthesizer = (*Client)(nil)

type softClicheRule struct {
	pat *regexp.Regexp
	rep string
}

var softClicheRules = []softClicheRule{
	{regexp.MustCompile(`(?i)\ba testament to\b`), "clear proof of"},
	{regexp.MustCompile(`(?i)\btestament to\b`), "clear sign of"},
	{regexp.MustCompile(`(?i)\bdelve into\b`), "look closely at"},
	{regexp.MustCompile(`(?i)\bin conclusion,\s*`), "Overall, "},
	{regexp.MustCompile(`(?i)\bmasterclass\b`), "standout display"},
	{regexp.MustCompile(`(?i)\btapestry\b`), "mix"},
}

func normalizeSoftCliches(raw string) string {
	out := strings.TrimSpace(raw)
	for _, r := range softClicheRules {
		out = r.pat.ReplaceAllString(out, r.rep)
	}
	return out
}

func normalizeSoftSlice(items []string) []string {
	out := make([]string, 0, len(items))
	for _, s := range items {
		if cleaned := normalizeSoftCliches(s); cleaned != "" {
			out = append(out, cleaned)
		}
	}
	return out
}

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

// SynthesizeMatchReport generates an 800-1000 word fan-style match report strictly from verified match facts.
func (c *Client) SynthesizeMatchReport(
	ctx context.Context,
	match domain.Match,
	facts domain.MatchFactSheet,
) (*domain.EditorialArticle, error) {
	if c.IsCircuitOpen() {
		return nil, fmt.Errorf("ai gateway circuit breaker is open")
	}

	raw, err := c.callEditorialGateway(ctx, buildEditorialPrompt(facts))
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
	category := normalizeSoftCliches(parsed.Category)
	if category == "" {
		category = "Match Report"
	}
	content := normalizeSoftSlice(parsed.Content)
	wc := domain.CountWords(content)
	readMin := max(4, (wc+100)/200)
	return &domain.EditorialArticle{
		Slug:                 domain.BuildEditorialSlug(match),
		Title:                normalizeSoftCliches(parsed.Title),
		Subtitle:             normalizeSoftCliches(parsed.Subtitle),
		AuthorName:           "Dirza Aulia",
		AuthorRole:           "Founder & Football Fan",
		AuthorAvatar:         "/app_icon.png",
		AuthorBio:            "Independent football fan and developer sharing straightforward match reports, fixtures, and official highlights on Football Highlights & Clips.",
		PublishedAt:          now,
		UpdatedAt:            now,
		ReadTime:             fmt.Sprintf("%d min read", readMin),
		Category:             category,
		Tags:                 normalizeSoftSlice(parsed.Tags),
		Excerpt:              normalizeSoftCliches(parsed.Excerpt),
		HeroImage:            domain.HeroImageForLeague(match.CompetitionName),
		Content:              content,
		KeyTacticalTakeaways: normalizeSoftSlice(parsed.KeyTacticalTakeaways),
		RelatedLeague:        match.CompetitionName,
		Status:               "published",
		Source:               "ai_tactical_lab",
	}
}

func buildEditorialPrompt(facts domain.MatchFactSheet) string {
	return fmt.Sprintf(
		"Write a natural, straightforward 880-1050 word football match report from the perspective of an everyday football fan covering %s vs %s (%s, %s, final score %d-%d).\n\n"+
			"Use ONLY the verified facts below. Do NOT invent any players, managers, goal minutes, injuries, quotes, or statistics not listed here:\n%s\n"+
			"Style rules:\n"+
			"- Write casually and clearly for fellow supporters—explain how the score developed, the key goals and cards, what the stats show, and what the result means next.\n"+
			"- Keep paragraphs substantial and use simple everyday football language. Zero emojis.\n"+
			"- Return ONLY valid JSON with keys: title, subtitle, category ('Match Report'), tags (array of 5 strings), excerpt (1-2 clear sentences), "+
			"content (array of 12-15 strings totaling 880-1050 words, with 4 headings starting with '## ': '## How the Match Unfolded', '## Key Moments', '## By the Numbers', '## What It Means Next'), "+
			"and key_tactical_takeaways (array of 3-4 short plain-English takeaways).",
		facts.HomeTeam, facts.AwayTeam, facts.CompetitionName, facts.MatchDate, facts.HomeScore, facts.AwayScore, facts.FormatForPrompt(),
	)
}

func (c *Client) callEditorialGateway(ctx context.Context, prompt string) (string, error) {
	reqBody, err := json.Marshal(chatCompletionReq{
		Model:          "auto",
		MaxTokens:      8000,
		ResponseFormat: &responseFormatSpec{Type: "json_object"},
		Messages: []chatMessage{
			{Role: "system", Content: "You are a football supporter writing friendly, factual, plain-English match reports strictly from supplied match facts. Never invent names, minutes, quotes, injuries, or stats. Respond with strict JSON only."},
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
