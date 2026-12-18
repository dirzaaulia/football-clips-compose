// Package gemini asks the Gemini API to watch a public YouTube video and classify it.
package gemini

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

const (
	defaultModel = "gemini-3.1-flash-lite"
	baseURL      = "https://generativelanguage.googleapis.com/v1beta/models/"
	cooldown     = time.Hour
)

// Verifier calls the free tier only. After a 429 it stays quiet for an hour instead of retrying.
type Verifier struct {
	apiKey string
	model  string
	http   *http.Client

	mu          sync.Mutex
	busyUntil   time.Time
	callsToday  int
	dayOfCalls  string
	dailyBudget int
}

// NewVerifier returns nil-safe verifier; with an empty key every call reports ErrVerifierBusy.
func NewVerifier(apiKey, model string, dailyBudget int) *Verifier {
	if model == "" {
		model = defaultModel
	}
	return &Verifier{apiKey: apiKey, model: model, http: &http.Client{Timeout: 3 * time.Minute}, dailyBudget: dailyBudget}
}

// Verify implements ports.VideoVerifier.
func (v *Verifier) Verify(ctx context.Context, m domain.Match, videoID string) (domain.VideoVerdict, error) {
	if !v.allow() {
		return domain.VideoVerdict{}, ports.ErrVerifierBusy
	}
	body, err := json.Marshal(buildRequest(m, videoID))
	if err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("encode gemini request: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+v.model+":generateContent", bytes.NewReader(body))
	if err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("build gemini request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", v.apiKey)
	resp, err := v.http.Do(req)
	if err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("call gemini: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	return v.parse(resp.StatusCode, raw)
}

func (v *Verifier) allow() bool {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.apiKey == "" || time.Now().Before(v.busyUntil) {
		return false
	}
	day := time.Now().UTC().Format("2006-01-02")
	if v.dayOfCalls != day {
		v.dayOfCalls, v.callsToday = day, 0
	}
	if v.dailyBudget > 0 && v.callsToday >= v.dailyBudget {
		return false
	}
	v.callsToday++
	return true
}

func (v *Verifier) parse(status int, raw []byte) (domain.VideoVerdict, error) {
	switch {
	case status == http.StatusTooManyRequests:
		v.mu.Lock()
		v.busyUntil = time.Now().Add(cooldown)
		v.mu.Unlock()
		return domain.VideoVerdict{}, ports.ErrVerifierBusy
	case status == http.StatusForbidden || status == http.StatusBadRequest || status == http.StatusNotFound:
		return domain.VideoVerdict{}, ports.ErrVideoUnwatchable
	case status != http.StatusOK:
		return domain.VideoVerdict{}, fmt.Errorf("gemini status %d", status)
	}
	return decodeVerdict(raw, v.model)
}

func decodeVerdict(raw []byte, model string) (domain.VideoVerdict, error) {
	var env struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}
	if err := json.Unmarshal(raw, &env); err != nil || len(env.Candidates) == 0 || len(env.Candidates[0].Content.Parts) == 0 {
		return domain.VideoVerdict{}, fmt.Errorf("decode gemini envelope: %w", err)
	}
	var out struct {
		Kind       string  `json:"kind"`
		GoalsShown int     `json:"goals_shown"`
		Confidence float64 `json:"confidence"`
		Reason     string  `json:"reason"`
	}
	text := strings.TrimSpace(env.Candidates[0].Content.Parts[0].Text)
	if err := json.Unmarshal([]byte(text), &out); err != nil || out.Kind == "" {
		return domain.VideoVerdict{}, fmt.Errorf("decode gemini verdict: %w", err)
	}
	return domain.VideoVerdict{
		Kind: out.Kind, GoalsShown: out.GoalsShown, Confidence: out.Confidence, Reason: out.Reason,
		Model: model, At: time.Now().UTC(),
	}, nil
}
