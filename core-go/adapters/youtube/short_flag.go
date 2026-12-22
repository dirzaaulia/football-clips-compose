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

// flagShorts marks short-duration candidates that YouTube serves as Shorts.
// Probes are fail-closed: if a probe fails (429/403/timeout/backoff), the video is NOT cached
// and is dropped for this sweep so vertical Shorts can never slip through.
func (c *Client) flagShorts(ctx context.Context, cands []domain.VideoCandidate) []domain.VideoCandidate {
	if c.shortsProbe == nil {
		return cands
	}
	out := make([]domain.VideoCandidate, 0, len(cands))
	for i := range cands {
		v := cands[i]
		if v.DurationSeconds <= 0 || v.DurationSeconds > shortMaxSeconds {
			out = append(out, v)
			continue
		}
		if known, ok := c.shortCache.Load(v.VideoID); ok {
			if isShort, valid := known.(bool); valid {
				v.IsShort = isShort
				out = append(out, v)
				continue
			}
		}
		isShort, probedOK := c.shortsProbe.IsShortURL(ctx, v.VideoID)
		if !probedOK {
			continue
		}
		v.IsShort = isShort
		c.shortCache.Store(v.VideoID, isShort)
		out = append(out, v)
	}
	return out
}

// IsShortURL reports whether YouTube serves the video as a Short (HEAD /shorts/{id} answers 200 instead of redirecting).
// The second return value is false when the probe could not determine the answer (fail-closed).
func (p *ShortsProbe) IsShortURL(ctx context.Context, videoID string) (bool, bool) {
	if p.isBackedOff() {
		return false, false
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, "https://www.youtube.com/shorts/"+videoID, nil)
	if err != nil {
		return false, false
	}
	req.Header.Set("User-Agent", "Mozilla/5.0")
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return false, false
	}
	_ = resp.Body.Close()
	p.checkStatusBackoff(resp.StatusCode)
	if resp.StatusCode == http.StatusOK {
		return true, true
	}
	if resp.StatusCode == http.StatusMovedPermanently || resp.StatusCode == http.StatusFound || resp.StatusCode == http.StatusSeeOther {
		return false, true
	}
	return false, false
}

// HasKeyword reports whether a title carries a highlight word from the taxonomy table or the built-in baseline.
func (c *Client) HasKeyword(title string) bool {
	return domain.HasHighlightKeyword(title) || (c.taxonomy != nil && c.taxonomy.HasPositiveHighlight(title))
}

// IsShort reports whether a short-duration video is served as a Short.
func (c *Client) IsShort(ctx context.Context, videoID string, durationSeconds int) bool {
	probe := []domain.VideoCandidate{{VideoID: videoID, DurationSeconds: durationSeconds}}
	out := c.flagShorts(ctx, probe)
	return len(out) > 0 && out[0].IsShort
}
