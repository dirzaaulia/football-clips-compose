package main

import (
	"context"
	"fmt"
	"log/slog"
	"sort"
	"strings"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
)

type chResult struct {
	ID       string
	Refs     []chRef
	Info     *chInfo
	Last     time.Time
	Probed   int
	EmbedPct float64
	Coverage float64
	Flags    []string
}

var highlightWords = []string{"highlight", "resumen", "resumo", "melhores", "samenvatting", "zusammenfassung", "résumé", "resume", "extended", "goals", "ملخص", "cuplikan", "sintesi", "özet", "ozet"}

func isHighlightTitle(t string) bool {
	l := strings.ToLower(t)
	for _, w := range highlightWords {
		if strings.Contains(l, w) {
			return true
		}
	}
	return false
}

func auditChannels(ctx context.Context, yt *ytAPI, refs []chRef) []*chResult {
	byID := map[string]*chResult{}
	var order []string
	for _, r := range refs {
		if byID[r.ChannelID] == nil {
			byID[r.ChannelID] = &chResult{ID: r.ChannelID}
			order = append(order, r.ChannelID)
		}
		byID[r.ChannelID].Refs = append(byID[r.ChannelID].Refs, r)
	}
	infos, err := yt.channels(ctx, order)
	if err != nil {
		slog.Warn("channels lookup incomplete", slog.String("err", err.Error()))
	}
	probe := probeChannels(ctx, yt, order, byID, infos)
	status, _ := yt.videoStatus(ctx, probe)
	applyProbe(byID, status)
	out := make([]*chResult, 0, len(order))
	for _, id := range order {
		flagChannel(byID[id])
		out = append(out, byID[id])
	}
	return out
}

func applyProbe(byID map[string]*chResult, vids []vidInfo) {
	groups := map[string][]vidInfo{}
	for _, v := range vids {
		groups[v.ChannelID] = append(groups[v.ChannelID], v)
	}
	for id, vs := range groups {
		use := vs
		var hl []vidInfo
		for _, v := range vs {
			if isHighlightTitle(v.Title) {
				hl = append(hl, v)
			}
		}
		if len(hl) > 0 {
			use = hl
		}
		emb, cov := 0.0, 0.0
		for _, v := range use {
			if v.Embeddable {
				emb++
			}
			cov += domain.CalculateWorldwideWatchability(&domain.RegionInfo{Allowed: v.Allowed, Blocked: v.Blocked})
		}
		r := byID[id]
		r.Probed = len(use)
		r.EmbedPct = emb / float64(len(use)) * 100
		r.Coverage = cov / float64(len(use))
	}
}

func flagChannel(r *chResult) {
	if r.Info == nil {
		r.Flags = append(r.Flags, "DEAD_OR_INVALID_ID")
		return
	}
	if !r.Last.IsZero() && time.Since(r.Last) > 90*24*time.Hour {
		r.Flags = append(r.Flags, "STALE_90D")
	}
	clubs := 0
	for _, ref := range r.Refs {
		if ref.Level == "club" {
			clubs++
		}
	}
	if clubs >= 3 {
		r.Flags = append(r.Flags, fmt.Sprintf("SHARED_BY_%d_CLUBS", clubs))
	}
	for _, ref := range r.Refs {
		if ref.Level == "club" && clubs < 3 && !domain.TeamMatchesTitle(r.Info.Title, ref.Owner) {
			r.Flags = append(r.Flags, "NAME_MISMATCH:"+ref.Owner)
		}
		if ref.Handle != "" && r.Info.Handle != "" && !strings.EqualFold(ref.Handle, r.Info.Handle) {
			r.Flags = append(r.Flags, "HANDLE_MISMATCH:"+ref.Handle+"!="+r.Info.Handle)
			break
		}
	}
	sort.Strings(r.Flags)
}

// probeChannels attaches channel info and fetches the newest uploads of every resolvable channel.
func probeChannels(ctx context.Context, yt *ytAPI, order []string, byID map[string]*chResult, infos map[string]chInfo) []vidInfo {
	var probe []vidInfo
	for _, id := range order {
		in, ok := infos[id]
		if !ok {
			continue
		}
		res := byID[id]
		res.Info = &in
		vids, err := yt.recentUploads(ctx, id, 6)
		if err != nil {
			if yt.used >= yt.budget {
				break
			}
			res.Flags = append(res.Flags, "NO_UPLOADS_PLAYLIST")
			continue
		}
		probe = append(probe, vids...)
		for _, v := range vids {
			if v.Published.After(res.Last) {
				res.Last = v.Published
			}
		}
	}
	return probe
}
