package main

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
)

type ytAPI struct {
	key    string
	budget int
	used   int
	client *http.Client
}

func newYT(key string, budget int) *ytAPI {
	return &ytAPI{key: key, budget: budget, client: &http.Client{Timeout: 20 * time.Second}}
}

type chInfo struct {
	Title, Handle, Country string
	Subs                   int
}

type vidInfo struct {
	ID, Title, ChannelID string
	Published            time.Time
	Embeddable           bool
	Allowed, Blocked     []string
	Seconds              int
}

func (y *ytAPI) get(ctx context.Context, path string, q url.Values, v any) error {
	if y.used >= y.budget {
		return fmt.Errorf("quota budget %d exhausted", y.budget)
	}
	q.Set("key", y.key)
	y.used++
	return getJSON(ctx, "https://www.googleapis.com/youtube/v3/"+path+"?"+q.Encode(), v)
}

func (y *ytAPI) channels(ctx context.Context, ids []string) (map[string]chInfo, error) {
	out := map[string]chInfo{}
	for s := 0; s < len(ids); s += 50 {
		var p struct {
			Items []struct {
				ID      string `json:"id"`
				Snippet struct {
					Title, CustomURL, Country string
				} `json:"snippet"`
				Statistics struct {
					SubscriberCount string `json:"subscriberCount"`
				} `json:"statistics"`
			} `json:"items"`
		}
		q := url.Values{"part": {"snippet,statistics"}, "id": {strings.Join(ids[s:min(s+50, len(ids))], ",")}}
		if err := y.get(ctx, "channels", q, &p); err != nil {
			return out, err
		}
		for _, it := range p.Items {
			n, _ := strconv.Atoi(it.Statistics.SubscriberCount)
			out[it.ID] = chInfo{Title: it.Snippet.Title, Handle: it.Snippet.CustomURL, Country: it.Snippet.Country, Subs: n}
		}
	}
	return out, nil
}

// recentUploads returns the newest uploads of a channel (playlistItems, 1 quota unit).
func (y *ytAPI) recentUploads(ctx context.Context, channelID string, n int) ([]vidInfo, error) {
	var p struct {
		Items []struct {
			Snippet struct {
				Title, PublishedAt string
				ResourceID         struct {
					VideoID string `json:"videoId"`
				} `json:"resourceId"`
			} `json:"snippet"`
		} `json:"items"`
	}
	if len(channelID) < 3 || !strings.HasPrefix(channelID, "UC") {
		return nil, fmt.Errorf("invalid channel id %q", channelID)
	}
	q := url.Values{"part": {"snippet"}, "playlistId": {"UU" + channelID[2:]}, "maxResults": {strconv.Itoa(n)}}
	if err := y.get(ctx, "playlistItems", q, &p); err != nil {
		return nil, err
	}
	var out []vidInfo
	for _, it := range p.Items {
		t, _ := time.Parse(time.RFC3339, it.Snippet.PublishedAt)
		out = append(out, vidInfo{ID: it.Snippet.ResourceID.VideoID, Title: it.Snippet.Title, ChannelID: channelID, Published: t})
	}
	return out, nil
}

func (y *ytAPI) videoStatus(ctx context.Context, vids []vidInfo) ([]vidInfo, error) {
	var out []vidInfo
	for s := 0; s < len(vids); s += 50 {
		batch := vids[s:min(s+50, len(vids))]
		ids := make([]string, len(batch))
		for i, v := range batch {
			ids[i] = v.ID
		}
		var p struct {
			Items []struct {
				ID             string `json:"id"`
				ContentDetails struct {
					Duration          string                              `json:"duration"`
					RegionRestriction struct{ Allowed, Blocked []string } `json:"regionRestriction"`
				} `json:"contentDetails"`
				Status struct {
					Embeddable bool `json:"embeddable"`
				} `json:"status"`
			} `json:"items"`
		}
		q := url.Values{"part": {"status,contentDetails"}, "id": {strings.Join(ids, ",")}}
		if err := y.get(ctx, "videos", q, &p); err != nil {
			return out, err
		}
		byID := map[string]vidInfo{}
		for _, v := range batch {
			byID[v.ID] = v
		}
		for _, it := range p.Items {
			v := byID[it.ID]
			v.Embeddable, v.Allowed, v.Blocked = it.Status.Embeddable, it.ContentDetails.RegionRestriction.Allowed, it.ContentDetails.RegionRestriction.Blocked
			v.Seconds = youtube.ParseISODuration(it.ContentDetails.Duration)
			out = append(out, v)
		}
	}
	return out, nil
}
