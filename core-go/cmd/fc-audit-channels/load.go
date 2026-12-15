package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"
)

// chRef is one place a channel id is referenced from the whitelist.
type chRef struct {
	ChannelID string
	Level     string // competition | competition-backup | club | broadcaster
	Owner     string
	Handle    string
	Scope     string // competition code or country list
}

func getJSON(ctx context.Context, url string, v any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return fmt.Errorf("build request: %w", err)
	}
	c := &http.Client{Timeout: 30 * time.Second}
	resp, err := c.Do(req)
	if err != nil {
		return fmt.Errorf("get %s: %w", url, err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("get %s: status %d", url, resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(v)
}

func loadWhitelist(ctx context.Context, base string) ([]chRef, error) {
	var raw []map[string]any
	if err := getJSON(ctx, base+"/competitions?select=id,name,youtube_handle,youtube_channel_id,backup_channel_handles,backup_channel_ids&is_active=eq.true", &raw); err != nil {
		return nil, err
	}
	var refs []chRef
	for _, c := range raw {
		id, _ := c["id"].(string)
		refs = appendRef(refs, c["youtube_channel_id"], "competition", id, c["youtube_handle"], id)
		for i, b := range anyList(c["backup_channel_ids"]) {
			refs = appendRef(refs, b, "competition-backup", id, listAt(c["backup_channel_handles"], i), id)
		}
	}
	return loadClubsAndBroadcasters(ctx, base, refs)
}

func loadClubsAndBroadcasters(ctx context.Context, base string, refs []chRef) ([]chRef, error) {
	var clubs, bcs []map[string]any
	if err := getJSON(ctx, base+"/supported_clubs?select=name,competition_code,youtube_handle,youtube_channel_id&limit=3000", &clubs); err != nil {
		return nil, err
	}
	if err := getJSON(ctx, base+"/broadcasters?select=name,channel_handle,channel_id,competitions,allowed_countries,status&limit=1000", &bcs); err != nil {
		return nil, err
	}
	for _, c := range clubs {
		refs = appendRef(refs, c["youtube_channel_id"], "club", str(c["name"]), c["youtube_handle"], str(c["competition_code"]))
	}
	for _, b := range bcs {
		if str(b["status"]) != "ACTIVE" {
			continue
		}
		refs = appendRef(refs, b["channel_id"], "broadcaster", str(b["name"]), b["channel_handle"], fmt.Sprint(b["allowed_countries"]))
	}
	return refs, nil
}

func str(v any) string { s, _ := v.(string); return s }

func anyList(v any) []string {
	var out []string
	if l, ok := v.([]any); ok {
		for _, x := range l {
			out = append(out, str(x))
		}
	}
	return out
}

func listAt(v any, i int) any {
	if l := anyList(v); i < len(l) {
		return l[i]
	}
	return ""
}

func appendRef(refs []chRef, id any, level, owner string, handle any, scope string) []chRef {
	cid := str(id)
	if cid == "" {
		return refs
	}
	return append(refs, chRef{ChannelID: cid, Level: level, Owner: owner, Handle: str(handle), Scope: scope})
}
