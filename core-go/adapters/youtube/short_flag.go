package youtube

import (
	"context"
	"net/http"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

// shortMaxSeconds is the longest duration a YouTube Short can have.
const shortMaxSeconds = 180

// WithShortsProbe lets enrichment flag vertical Shorts, which never count as match highlights.
func (c *Client) WithShortsProbe(p *ShortsProbe) *Client {
	c.shortsProbe = p
	return c
}

// flagShorts marks short-duration candidates that YouTube serves as Shorts. Each video is probed once per run.
func (c *Client) flagShorts(ctx context.Context, cands []domain.VideoCandidate) {
	if c.shortsProbe == nil {
		return
	}
	for i := range cands {
		v := &cands[i]
		if v.DurationSeconds <= 0 || v.DurationSeconds > shortMaxSeconds {
			continue
		}
		if known, ok := c.shortCache.Load(v.VideoID); ok {
			v.IsShort = known.(bool)
			continue
		}
		v.IsShort = c.shortsProbe.IsShortURL(ctx, v.VideoID)
		c.shortCache.Store(v.VideoID, v.IsShort)
	}
}

// IsShortURL reports whether YouTube serves the video as a Short (HEAD /shorts/{id} answers 200 instead of redirecting).
func (p *ShortsProbe) IsShortURL(ctx context.Context, videoID string) bool {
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

// HasKeyword reports whether a title carries a highlight word from the taxonomy table or the built-in baseline.
func (c *Client) HasKeyword(title string) bool {
	return domain.HasHighlightKeyword(title) || (c.taxonomy != nil && c.taxonomy.HasPositiveHighlight(title))
}

// IsShort reports whether a short-duration video is served as a Short.
func (c *Client) IsShort(ctx context.Context, videoID string, durationSeconds int) bool {
	probe := []domain.VideoCandidate{{VideoID: videoID, DurationSeconds: durationSeconds}}
	c.flagShorts(ctx, probe)
	return probe[0].IsShort
}
