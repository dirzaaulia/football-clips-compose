package youtube

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type rewriteTransport struct{ target string }

func (t rewriteTransport) RoundTrip(r *http.Request) (*http.Response, error) {
	r.URL.Scheme, r.URL.Host = "http", strings.TrimPrefix(t.target, "http://")
	return http.DefaultTransport.RoundTrip(r)
}

func TestFetchShortStatsHidesPrivateAndHiddenLikes(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"items":[
			{"id":"a","statistics":{"likeCount":"311","viewCount":"9000"},"status":{"embeddable":true,"privacyStatus":"public"}},
			{"id":"b","statistics":{"viewCount":"10"},"status":{"embeddable":true,"privacyStatus":"public"}},
			{"id":"c","statistics":{"likeCount":"5","viewCount":"1"},"status":{"embeddable":true,"privacyStatus":"private"}}]}`))
	}))
	defer srv.Close()
	c := NewClient("k", NewRSSClient(), nil)
	c.httpClient = &http.Client{Transport: rewriteTransport{target: srv.URL}}
	c.dailyLimit = 1000
	got, err := c.FetchShortStats(context.Background(), []string{"a", "b", "c"})
	if err != nil {
		t.Fatal(err)
	}
	if got["a"].Likes == nil || *got["a"].Likes != 311 || got["a"].Views != 9000 {
		t.Fatalf("a = %+v", got["a"])
	}
	if got["b"].Likes != nil {
		t.Fatal("hidden likes must be nil, not 0")
	}
	if _, ok := got["c"]; ok {
		t.Fatal("non-public video must be retired")
	}
}
