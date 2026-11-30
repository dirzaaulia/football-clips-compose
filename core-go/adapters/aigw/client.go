package aigw

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// Client implements ports.AIGateway with a 3-strike circuit breaker and deterministic fallback.
type Client struct {
	gatewayURL          string
	authToken           string
	httpClient          *http.Client
	articleClient       *http.Client
	cbMu                sync.RWMutex
	consecutiveFailures int
	circuitOpenUntil    time.Time
}

var _ ports.AIGateway = (*Client)(nil)

type aiSelectionJSON struct {
	SelectedIndex int    `json:"selected_index"`
	VideoID       string `json:"video_id"`
	Score         int    `json:"score"`
	Reason        string `json:"reason"`
}

// NewClient instantiates the AI Gateway client.
func NewClient(gatewayURL, authToken string) *Client {
	if gatewayURL == "" {
		gatewayURL = "http://jarvis-gateway:8080"
	}
	return &Client{
		gatewayURL:    strings.TrimRight(gatewayURL, "/"),
		authToken:     authToken,
		httpClient:    &http.Client{Timeout: 20 * time.Second},
		articleClient: &http.Client{Timeout: 180 * time.Second},
	}
}

// IsCircuitOpen returns true if recent failures exceed the threshold.
func (c *Client) IsCircuitOpen() bool {
	c.cbMu.RLock()
	defer c.cbMu.RUnlock()
	return time.Now().Before(c.circuitOpenUntil)
}

func (c *Client) recordSuccess() {
	c.cbMu.Lock()
	defer c.cbMu.Unlock()
	c.consecutiveFailures = 0
	c.circuitOpenUntil = time.Time{}
}

func (c *Client) recordFailure() {
	c.cbMu.Lock()
	defer c.cbMu.Unlock()
	c.consecutiveFailures++
	if c.consecutiveFailures >= 3 {
		c.circuitOpenUntil = time.Now().Add(5 * time.Minute)
	}
}

// EvaluateCandidates evaluates video candidates using AI Gateway with deterministic fallback.
func (c *Client) EvaluateCandidates(
	ctx context.Context,
	match domain.Match,
	candidates []domain.VideoCandidate,
) (*domain.CandidateEvaluation, error) {
	if len(candidates) == 0 {
		return nil, fmt.Errorf("no candidates provided for evaluation")
	}
	if c.IsCircuitOpen() {
		return c.evaluateDeterministic(match, candidates), nil
	}

	eval, err := c.evaluateWithAI(ctx, match, candidates)
	if err != nil {
		c.recordFailure()
		return c.evaluateDeterministic(match, candidates), nil
	}

	c.recordSuccess()
	return eval, nil
}

func (c *Client) evaluateWithAI(
	ctx context.Context,
	match domain.Match,
	candidates []domain.VideoCandidate,
) (*domain.CandidateEvaluation, error) {
	prompt := buildCandidatePrompt(match, candidates)
	reqBody, err := json.Marshal(chatCompletionReq{
		Model: "auto",
		Messages: []chatMessage{
			{Role: "system", Content: "Select the single best official match highlight video. Return strict JSON only."},
			{Role: "user", Content: prompt},
		},
	})
	if err != nil {
		return nil, err
	}

	raw, err := c.postCompletion(ctx, reqBody)
	if err != nil {
		return nil, err
	}
	return resolveAISelection(match, candidates, raw)
}

func (c *Client) postCompletion(ctx context.Context, reqBody []byte) (string, error) {
	url := fmt.Sprintf("%s/v1/chat/completions", c.gatewayURL)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(reqBody))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	if c.authToken != "" {
		req.Header.Set("Authorization", "Bearer "+c.authToken)
	}

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("ai gateway returned status %d", resp.StatusCode)
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, 512<<10))
	if err != nil {
		return "", fmt.Errorf("read ai gateway body: %w", err)
	}
	var out chatCompletionResp
	if err := json.Unmarshal(body, &out); err != nil || len(out.Choices) == 0 {
		return "", fmt.Errorf("invalid ai gateway completion response")
	}
	return out.Choices[0].Message.Content, nil
}

func buildCandidatePrompt(match domain.Match, candidates []domain.VideoCandidate) string {
	var b strings.Builder
	fmt.Fprintf(&b, "Match: %s vs %s (%s).\nCandidates:\n", match.HomeTeamName, match.AwayTeamName, match.CompetitionName)
	for i, cand := range candidates {
		fmt.Fprintf(&b, "%d. id=%s title=%q channel=%q tier=%d duration=%ds embed=%t ww=%.1f%%\n",
			i, cand.VideoID, cand.Title, cand.ChannelHandle, cand.Tier, cand.DurationSeconds, cand.IsEmbeddable, cand.WatchabilityPct)
	}
	b.WriteString(`Return JSON: {"selected_index": 0, "video_id": "...", "score": 90, "reason": "..."}`)
	return b.String()
}

func resolveAISelection(match domain.Match, candidates []domain.VideoCandidate, raw string) (*domain.CandidateEvaluation, error) {
	var sel aiSelectionJSON
	if err := json.Unmarshal([]byte(stripMarkdownJSONFence(raw)), &sel); err != nil {
		return nil, fmt.Errorf("parse ai selection json: %w", err)
	}

	chosen, ok := findChosenCandidate(candidates, sel)
	if !ok || !IsValidHighlightCandidate(match, chosen) {
		return nil, fmt.Errorf("ai selection failed safety validation")
	}

	score := sel.Score
	if score < 70 || score > 100 {
		score = 90
	}
	reason := strings.TrimSpace(sel.Reason)
	if reason == "" {
		reason = "Selected and verified via AI Gateway"
	}
	return &domain.CandidateEvaluation{
		VideoID:   chosen.VideoID,
		Verdict:   "ACCEPTED",
		Score:     score,
		Reason:    reason,
		Evaluator: "ORACLE_GATEWAY",
	}, nil
}

func findChosenCandidate(candidates []domain.VideoCandidate, sel aiSelectionJSON) (domain.VideoCandidate, bool) {
	for _, c := range candidates {
		if sel.VideoID != "" && c.VideoID == sel.VideoID {
			return c, true
		}
	}
	if sel.SelectedIndex >= 0 && sel.SelectedIndex < len(candidates) {
		return candidates[sel.SelectedIndex], true
	}
	return domain.VideoCandidate{}, false
}

// IsValidHighlightCandidate checks whether a candidate satisfies all deterministic highlight gates.
func IsValidHighlightCandidate(match domain.Match, cand domain.VideoCandidate) bool {
	if cand.PublishedAt != nil && !match.UTCDate.IsZero() && cand.PublishedAt.Before(match.UTCDate.Add(30*time.Minute)) {
		return false
	}
	if cand.DurationSeconds > 0 && (cand.DurationSeconds < 45 || cand.DurationSeconds > 2400) {
		return false
	}
	tLower := strings.ToLower(cand.Title)
	tNorm := normalizeText(cand.Title)
	if strings.Contains(tLower, "#shorts") || strings.Contains(tLower, "/shorts") || isPreMatchOrNonHighlight(tLower) {
		return false
	}
	if !matchesTeam(tLower, strings.ToLower(match.HomeTeamName)) || !matchesTeam(tLower, strings.ToLower(match.AwayTeamName)) {
		return false
	}
	return hasHighlightSignal(tNorm)
}

func hasHighlightSignal(tNorm string) bool {
	keywords := []string{
		"highlight", "resumen", "resume", "resumo", "cuplikan", "sintesi",
		"samenvatting", "hoogtepunten", "zusammenfassung", "spielbericht",
		"temps forts", "goals", "goles", "tore", "buts", "ozet", "recap", "extended",
	}
	for _, kw := range keywords {
		if strings.Contains(tNorm, kw) {
			return true
		}
	}
	return false
}

func (c *Client) evaluateDeterministic(
	match domain.Match,
	candidates []domain.VideoCandidate,
) *domain.CandidateEvaluation {
	var bestCand *domain.VideoCandidate
	bestScore := -1.0

	for _, cand := range candidates {
		if !IsValidHighlightCandidate(match, cand) {
			continue
		}
		score := scoreDeterministicCandidate(cand)
		if score > bestScore {
			bestScore = score
			candCopy := cand
			bestCand = &candCopy
		}
	}

	if bestCand != nil && bestScore > 0 {
		return &domain.CandidateEvaluation{
			VideoID:   bestCand.VideoID,
			Verdict:   "ACCEPTED",
			Score:     int(bestScore),
			Reason:    fmt.Sprintf("Optimal highlight candidate selected (score: %.0f, reach: %.1f%%)", bestScore, bestCand.WatchabilityPct),
			Evaluator: "DETERMINISTIC_SCORER",
		}
	}

	return &domain.CandidateEvaluation{
		VideoID:   candidates[0].VideoID,
		Verdict:   "REJECTED",
		Score:     30,
		Reason:    "Candidates failed official highlight validation criteria",
		Evaluator: "DETERMINISTIC_FALLBACK",
	}
}
