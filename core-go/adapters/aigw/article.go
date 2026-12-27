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
	{regexp.MustCompile(`(?i)\ba testament to\b`), "a clear sign of"},
	{regexp.MustCompile(`(?i)\btestament to\b`), "clear sign of"},
	{regexp.MustCompile(`(?i)\bdelve into\b`), "look closely at"},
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
	Title                flexString      `json:"title"`
	Subtitle             flexString      `json:"subtitle"`
	Category             flexString      `json:"category"`
	Tags                 flexStringSlice `json:"tags"`
	Excerpt              flexString      `json:"excerpt"`
	Content              flexStringSlice `json:"content"`
	KeyTacticalTakeaways flexStringSlice `json:"key_tactical_takeaways"`
}

// SynthesizeMatchReport generates a neutral 450-650 word third-person match recap from verified facts.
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
	category := normalizeSoftCliches(string(parsed.Category))
	if category == "" {
		category = "Match Report"
	}
	content := normalizeSoftSlice([]string(parsed.Content))
	wc := domain.CountWords(content)
	readMin := max(3, (wc+100)/200)
	return &domain.EditorialArticle{
		Slug:                 domain.BuildEditorialSlug(match),
		Title:                normalizeSoftCliches(string(parsed.Title)),
		Subtitle:             normalizeSoftCliches(string(parsed.Subtitle)),
		AuthorName:           "Dirza Aulia",
		AuthorRole:           "Founder & Football Fan",
		AuthorAvatar:         "/app_icon.png",
		AuthorBio:            "Independent football fan and developer sharing straightforward match reports, fixtures, and official highlights on Football Highlights & Clips.",
		PublishedAt:          now,
		UpdatedAt:            now,
		ReadTime:             fmt.Sprintf("%d min read", readMin),
		Category:             category,
		Tags:                 normalizeSoftSlice([]string(parsed.Tags)),
		Excerpt:              normalizeSoftCliches(string(parsed.Excerpt)),
		HeroImage:            domain.HeroImageForLeague(match.CompetitionName),
		Content:              content,
		KeyTacticalTakeaways: normalizeSoftSlice([]string(parsed.KeyTacticalTakeaways)),
		RelatedLeague:        match.CompetitionName,
		Status:               "published",
		Source:               "automated_match_report",
	}
}

func buildEditorialPrompt(facts domain.MatchFactSheet) string {
	return fmt.Sprintf(
		"Write a neutral, easy-to-read 480-640 word football match recap for %s vs %s (%s, %s, final score %d-%d).\n\n"+
			"Verified match record (use ONLY these facts; never invent players, goal minutes, weather, crowd mood, injuries, quotes, or foul motives):\n%s\n"+
			"Strict voice and accuracy rules:\n"+
			"- Use neutral third-person ONLY. Always refer to clubs by name (%s or %s). Never take sides and never write first-person words (avoid first-person plural or singular pronouns).\n"+
			"- Focus on the story of the game: the biggest moments from commentary, saves, substitutions that paid off, key players involved, and what the recent form/table means.\n"+
			"- Always write dates in readable English (e.g. 'December 26, 2026'), never ISO format.\n"+
			"- Keep every player attached strictly to the team shown in parentheses; write natural fresh sentences instead of repeating verbatim shot descriptions.\n"+
			"- Mention statistics only lightly as context (with '%%' percentages exactly as shown). Never turn the report into a list of numbers.\n"+
			"- Use EXACTLY 4 concise '## ' section headings (with only ONE closing section at the end — never add separate Conclusion + Verdict + Summary headings).\n"+
			"- Keep paragraphs clean and readable with zero emojis. Return ONLY valid JSON with keys: title, subtitle, category ('Match Report'), tags (array of 5 strings), excerpt (1-2 clear sentences), "+
			"content (array of 8-12 strings totaling 480-640 words; each heading MUST be its own array element starting with '## ' and no newlines inside), "+
			"and key_tactical_takeaways (array of 3-4 short plain-English takeaways).",
		facts.HomeTeam, facts.AwayTeam, facts.CompetitionName, facts.MatchDate, facts.HomeScore, facts.AwayScore,
		facts.FormatForPrompt(), facts.HomeTeam, facts.AwayTeam,
	)
}

func (c *Client) callEditorialGateway(ctx context.Context, prompt string) (string, error) {
	reqBody, err := json.Marshal(chatCompletionReq{
		Model:          "auto",
		MaxTokens:      4000,
		ResponseFormat: &responseFormatSpec{Type: "json_object"},
		Messages: []chatMessage{
			{Role: "system", Content: "You are a neutral football reporter writing concise, accurate, third-person match recaps strictly from verified match facts and commentary. Never take sides, never use first-person pronouns, and never invent unverified scenes or numbers. Respond with strict JSON only."},
			{Role: "user", Content: prompt},
		},
	})
	if err != nil {
		return "", fmt.Errorf("marshal editorial request: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, fmt.Sprintf("%s/v1/chat/completions", c.gatewayURL), bytes.NewReader(reqBody))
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
