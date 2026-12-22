package gemini

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/ports"
)

const (
	baseURL     = "https://generativelanguage.googleapis.com/v1beta/models/"
	callTimeout = 150 * time.Second
)

var errModelGone = errors.New("model is not available")

// callModel asks one model to watch one video.
func (v *Verifier) callModel(ctx context.Context, model string, m domain.Match, videoID string) (domain.VideoVerdict, error) {
	body, err := json.Marshal(buildRequest(m, videoID))
	if err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("encode gemini request: %w", err)
	}
	ctx, cancel := context.WithTimeout(ctx, callTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+model+":generateContent", bytes.NewReader(body))
	if err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("build gemini request: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-goog-api-key", v.apiKey)
	client := &http.Client{Timeout: callTimeout}
	resp, err := client.Do(req)
	if err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("call gemini %s: %w", model, err)
	}
	defer func() { _ = resp.Body.Close() }()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	return parseResponse(resp.StatusCode, raw, model)
}

func parseResponse(status int, raw []byte, model string) (domain.VideoVerdict, error) {
	switch {
	case status == http.StatusTooManyRequests:
		return domain.VideoVerdict{}, ports.ErrVerifierBusy
	case status == http.StatusNotFound:
		return domain.VideoVerdict{}, errModelGone
	case status == http.StatusForbidden || status == http.StatusBadRequest:
		return domain.VideoVerdict{}, fmt.Errorf("gemini config/request rejected (%d): %s", status, strings.TrimSpace(string(raw)))
	case status != http.StatusOK:
		return domain.VideoVerdict{}, fmt.Errorf("gemini status %d", status)
	}
	return decodeVerdict(raw, model)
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
	if err := json.Unmarshal(raw, &env); err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("decode gemini envelope: %w", err)
	}
	if len(env.Candidates) == 0 || len(env.Candidates[0].Content.Parts) == 0 {
		return domain.VideoVerdict{}, fmt.Errorf("decode gemini envelope: empty candidates")
	}
	text := strings.TrimSpace(env.Candidates[0].Content.Parts[0].Text)
	if strings.HasPrefix(text, "[") {
		var list []json.RawMessage
		if err := json.Unmarshal([]byte(text), &list); err == nil && len(list) > 0 {
			text = string(list[0])
		}
	}
	var out struct {
		Kind       string  `json:"kind"`
		GoalsShown int     `json:"goals_shown"`
		Confidence float64 `json:"confidence"`
		Reason     string  `json:"reason"`
	}
	if err := json.Unmarshal([]byte(text), &out); err != nil {
		return domain.VideoVerdict{}, fmt.Errorf("decode gemini verdict: %w", err)
	}
	if out.Kind == "" {
		return domain.VideoVerdict{}, fmt.Errorf("decode gemini verdict: empty kind")
	}
	return domain.VideoVerdict{
		Kind: out.Kind, GoalsShown: out.GoalsShown, Confidence: out.Confidence, Reason: out.Reason,
		Model: model, At: time.Now().UTC(),
	}, nil
}
