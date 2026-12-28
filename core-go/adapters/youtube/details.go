package youtube

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

var isoDurationRegex = regexp.MustCompile(`PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?`)

// ParseISODuration parses an ISO 8601 duration (e.g. PT10M15S) into seconds.
func ParseISODuration(iso string) int {
	matches := isoDurationRegex.FindStringSubmatch(iso)
	if len(matches) == 0 {
		return 0
	}
	var hours, minutes, seconds int
	if matches[1] != "" {
		hours, _ = strconv.Atoi(matches[1])
	}
	if matches[2] != "" {
		minutes, _ = strconv.Atoi(matches[2])
	}
	if matches[3] != "" {
		seconds, _ = strconv.Atoi(matches[3])
	}
	return hours*3600 + minutes*60 + seconds
}

func parseISODuration(iso string) int {
	return ParseISODuration(iso)
}

type youtubeVideosResponse struct {
	Items []struct {
		ID      string `json:"id"`
		Snippet struct {
			LiveBroadcastContent string `json:"liveBroadcastContent"`
		} `json:"snippet"`
		ContentDetails struct {
			Duration          string `json:"duration"`
			RegionRestriction struct {
				Allowed []string `json:"allowed"`
				Blocked []string `json:"blocked"`
			} `json:"regionRestriction"`
		} `json:"contentDetails"`
		Status struct {
			Embeddable    bool   `json:"embeddable"`
			PrivacyStatus string `json:"privacyStatus"`
			UploadStatus  string `json:"uploadStatus"`
		} `json:"status"`
		Statistics struct {
			ViewCount string `json:"viewCount"`
			LikeCount string `json:"likeCount"`
		} `json:"statistics"`
	} `json:"items"`
}

// HasAPIKey reports whether a YouTube Data API v3 key is configured.
func (c *Client) HasAPIKey() bool {
	return c.apiKey != ""
}

// EnrichCandidateDetails fetches real contentDetails and region restrictions from YouTube API.
// Candidates checked against videos.list that are deleted, private, or unprocessed are dropped.
func (c *Client) EnrichCandidateDetails(
	ctx context.Context,
	candidates []domain.VideoCandidate,
) ([]domain.VideoCandidate, error) {
	if len(candidates) == 0 || c.apiKey == "" {
		return candidates, nil
	}
	checked := make(map[string]bool, len(candidates))
	for start := 0; start < len(candidates); start += 50 {
		end := start + 50
		if end > len(candidates) {
			end = len(candidates)
		}
		if err := c.enrichBatch(ctx, candidates[start:end], checked); err != nil {
			return candidates, err
		}
	}
	candidates = dropUnhealthyChecked(candidates, checked)
	return c.flagShorts(ctx, candidates), nil
}

func dropUnhealthyChecked(candidates []domain.VideoCandidate, checked map[string]bool) []domain.VideoCandidate {
	if len(checked) == 0 {
		return candidates
	}
	out := make([]domain.VideoCandidate, 0, len(candidates))
	for _, cand := range candidates {
		if checked[cand.VideoID] && !cand.DetailsEnriched {
			continue
		}
		out = append(out, cand)
	}
	return out
}

func collectUnenrichedIDs(batch []domain.VideoCandidate) ([]string, map[string]int) {
	var ids []string
	idMap := make(map[string]int, len(batch))
	for i, cand := range batch {
		if cand.VideoID != "" && !cand.DetailsEnriched {
			ids = append(ids, cand.VideoID)
			idMap[cand.VideoID] = i
		}
	}
	return ids, idMap
}

func (c *Client) enrichBatch(ctx context.Context, batch []domain.VideoCandidate, checked map[string]bool) error {
	ids, idMap := collectUnenrichedIDs(batch)
	if len(ids) == 0 {
		return nil
	}
	if err := c.ReserveQuota(1, true); err != nil {
		return err
	}
	endpoint := fmt.Sprintf(
		"https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status,statistics&id=%s&key=%s",
		url.QueryEscape(strings.Join(ids, ",")),
		url.QueryEscape(c.apiKey),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		c.RefundQuota(1)
		return redactAPIKeyError("create videos.list req", err, c.apiKey)
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return redactAPIKeyError("execute videos.list", err, c.apiKey)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return c.classifyHTTPError(resp, "videos.list")
	}
	var payload youtubeVideosResponse
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		return fmt.Errorf("decode videos.list: %w", err)
	}
	for _, id := range ids {
		checked[id] = true
	}
	applyBatchDetails(batch, idMap, payload)
	return nil
}

func isPlayableVideoStatus(privacyStatus, uploadStatus, liveBroadcastContent string) bool {
	if privacyStatus != "" && privacyStatus != "public" {
		return false
	}
	if uploadStatus != "" && uploadStatus != "processed" {
		return false
	}
	if liveBroadcastContent != "" && liveBroadcastContent != "none" {
		return false
	}
	return true
}

func applyBatchDetails(
	batch []domain.VideoCandidate,
	idMap map[string]int,
	payload youtubeVideosResponse,
) {
	for _, it := range payload.Items {
		idx, exists := idMap[it.ID]
		if !exists {
			continue
		}
		if !isPlayableVideoStatus(it.Status.PrivacyStatus, it.Status.UploadStatus, it.Snippet.LiveBroadcastContent) {
			continue
		}
		dur := parseISODuration(it.ContentDetails.Duration)
		if dur <= 0 {
			continue
		}
		cand := &batch[idx]
		cand.DurationSeconds = dur
		cand.IsEmbeddable = it.Status.Embeddable
		cand.ViewCount, _ = strconv.ParseInt(it.Statistics.ViewCount, 10, 64)
		cand.LikeCount, _ = strconv.ParseInt(it.Statistics.LikeCount, 10, 64)
		reg := &domain.RegionInfo{
			Allowed: it.ContentDetails.RegionRestriction.Allowed,
			Blocked: it.ContentDetails.RegionRestriction.Blocked,
		}
		cand.AllowedCountries = it.ContentDetails.RegionRestriction.Allowed
		cand.BlockedCountries = it.ContentDetails.RegionRestriction.Blocked
		cand.WatchabilityPct = domain.CalculateWorldwideWatchability(reg)
		cand.DetailsEnriched = true
	}
}

func normalizeText(s string) string {
	s = strings.ToLower(s)
	replacer := strings.NewReplacer(
		"ø", "o", "æ", "ae", "å", "a",
		"á", "a", "à", "a", "ã", "a", "â", "a", "ä", "a",
		"é", "e", "è", "e", "ê", "e", "ë", "e", "ě", "e",
		"í", "i", "ì", "i", "î", "i", "ï", "i", "ı", "i",
		"ó", "o", "ò", "o", "õ", "o", "ô", "o", "ö", "o",
		"ú", "u", "ù", "u", "û", "u", "ü", "u", "ů", "u",
		"ç", "c", "ć", "c", "č", "c", "ñ", "n", "ń", "n",
		"ş", "s", "š", "s", "ś", "s", "ß", "ss",
		"ğ", "g", "ł", "l", "ž", "z", "ź", "z", "ż", "z",
		"ř", "r", "đ", "d",
	)
	return replacer.Replace(s)
}
