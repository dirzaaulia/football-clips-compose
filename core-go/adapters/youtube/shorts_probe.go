package youtube

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/ports"
)

// ShortsProbe implements ports.ShortsProbe against public YouTube Shorts endpoints.
type ShortsProbe struct {
	httpClient       *http.Client
	mu               sync.RWMutex
	rateLimitedUntil time.Time
}

var _ ports.ShortsProbe = (*ShortsProbe)(nil)

func (p *ShortsProbe) isBackedOff() bool {
	p.mu.RLock()
	defer p.mu.RUnlock()
	return time.Now().Before(p.rateLimitedUntil)
}

func (p *ShortsProbe) checkStatusBackoff(code int) {
	if code == http.StatusTooManyRequests || code == http.StatusForbidden {
		p.mu.Lock()
		p.rateLimitedUntil = time.Now().Add(5 * time.Minute)
		p.mu.Unlock()
	}
}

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
	if p.isBackedOff() {
		return false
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
	p.checkStatusBackoff(resp.StatusCode)
	return resp.StatusCode == http.StatusOK
}

// FetchOEmbedTitleAndAuthor fetches public YouTube oEmbed title and channel name (0 API quota).
func (p *ShortsProbe) FetchOEmbedTitleAndAuthor(ctx context.Context, videoID string) (string, string, bool) {
	oembedURL := fmt.Sprintf(
		"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=%s&format=json",
		videoID,
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, oembedURL, nil)
	if err != nil {
		return "", "", false
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return "", "", false
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return "", "", false
	}
	var payload struct {
		Title      string `json:"title"`
		AuthorName string `json:"author_name"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 128*1024)).Decode(&payload); err != nil {
		return "", "", false
	}
	return strings.TrimSpace(payload.Title), strings.TrimSpace(payload.AuthorName), true
}

// IsEmbeddableOEmbed verifies oEmbed status for a video when Data API key is absent.
func (p *ShortsProbe) IsEmbeddableOEmbed(ctx context.Context, videoID string) bool {
	_, _, ok := p.FetchOEmbedTitleAndAuthor(ctx, videoID)
	return ok
}

// IsEmbedPagePlayable inspects /embed/{videoID} HTML for partner/playback locks (fails open on 429/403 for highlights).
func (p *ShortsProbe) IsEmbedPagePlayable(ctx context.Context, videoID string) bool {
	return p.checkEmbedPage(ctx, videoID, true)
}

// IsEmbedPagePlayableStrict fails CLOSED on 429/403/backoff (used by the Shorts 100% embeddable hard gate).
func (p *ShortsProbe) IsEmbedPagePlayableStrict(ctx context.Context, videoID string) bool {
	return p.checkEmbedPage(ctx, videoID, false)
}

func (p *ShortsProbe) checkEmbedPage(ctx context.Context, videoID string, failOpen bool) bool {
	if p.isBackedOff() {
		return failOpen
	}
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
	defer func() { _ = resp.Body.Close() }()
	p.checkStatusBackoff(resp.StatusCode)
	if resp.StatusCode != http.StatusOK {
		return failOpen && (resp.StatusCode == http.StatusTooManyRequests || resp.StatusCode == http.StatusForbidden)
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
