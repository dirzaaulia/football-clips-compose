package youtube

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// ShortsProbe implements ports.ShortsProbe against public YouTube Shorts endpoints.
type ShortsProbe struct {
	httpClient *http.Client
}

var _ ports.ShortsProbe = (*ShortsProbe)(nil)

// NewShortsProbe constructs an HTTP probe for YouTube Shorts eligibility and embeddability.
func NewShortsProbe() *ShortsProbe {
	return &ShortsProbe{
		httpClient: &http.Client{
			Timeout: 3 * time.Second,
			CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
	}
}

// IsShortForm checks title rules and HEAD /shorts/{videoID} redirect behavior.
func (p *ShortsProbe) IsShortForm(ctx context.Context, videoID, title string) bool {
	tLow := strings.ToLower(title)
	fillers := []string{
		"highlights", "resumen", "full match", "press conference", "interview",
		"extended", "samenvatting", "episode", "documentary", "podcast", "vlog",
	}
	for _, m := range fillers {
		if strings.Contains(tLow, m) {
			return false
		}
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, "https://www.youtube.com/shorts/"+videoID, nil)
	if err != nil {
		return false
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return false
	}
	_ = resp.Body.Close()
	return resp.StatusCode == http.StatusOK
}

// IsEmbeddableOEmbed verifies oEmbed status for a video when Data API key is absent.
func (p *ShortsProbe) IsEmbeddableOEmbed(ctx context.Context, videoID string) bool {
	oembedURL := fmt.Sprintf(
		"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=%s&format=json",
		videoID,
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, oembedURL, nil)
	if err != nil {
		return false
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return false
	}
	_ = resp.Body.Close()
	return resp.StatusCode == http.StatusOK
}

// IsEmbedPagePlayable inspects /embed/{videoID} HTML for partner/playback locks.
func (p *ShortsProbe) IsEmbedPagePlayable(ctx context.Context, videoID string) bool {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://www.youtube.com/embed/"+videoID, nil)
	if err != nil {
		return false
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36")
	req.Header.Set("Referer", "https://footballclips.web.app/")
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return false
	}
	bodyBytes, err := io.ReadAll(io.LimitReader(resp.Body, 512*1024))
	if err != nil {
		return false
	}
	html := string(bodyBytes)
	for _, marker := range []string{
		"UNPLAYABLE", "LOGIN_REQUIRED", `"errorScreen"`,
		"Playback on other websites has been disabled", "Video unavailable",
	} {
		if strings.Contains(html, marker) {
			return false
		}
	}
	return true
}
