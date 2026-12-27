package main

import (
	"context"
	"fmt"
	"sort"

	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

type leagueStats struct {
	finished, linked, met, unmetWithCatalog, projected, applied int
	linkedInCatalog, recognized                                 int
}

type report struct {
	repo    *postgres.Repository
	yt      *youtube.Client
	uc      *usecases.FindHighlightUseCase
	apply         bool
	onlyProjected bool
	verbose       bool
	leagues map[string]*leagueStats
}

func (r *report) stats(code string) *leagueStats {
	s := r.leagues[code]
	if s == nil {
		s = &leagueStats{}
		r.leagues[code] = s
	}
	return s
}

func (r *report) printUnmet(m domain.Match, cataloged []domain.VideoCandidate) {
	if r.verbose {
		fmt.Printf("UNMET %s %d %d %d\n", m.CompetitionID, m.ID, len(cataloged),
			len(usecases.EligibleCandidates(m, cataloged, "PRIMARY")))
	}
}

// visit counts one match and, when it misses the target, projects or applies what the catalog offers.
func (r *report) visit(ctx context.Context, m domain.Match) {
	s := r.stats(m.CompetitionID)
	s.finished++
	if m.HighlightVideoID != nil && *m.HighlightVideoID != "" {
		s.linked++
	}
	channels, err := r.repo.GetMatchChannels(ctx, m)
	if err != nil {
		return
	}
	cataloged := r.uc.CatalogCandidates(ctx, m, channels)
	r.checkRecall(ctx, m, s, channels, cataloged)
	if bad := r.junkLinks(ctx, m); len(bad) > 0 {
		if r.apply && !r.onlyProjected {
			r.replaceJunk(ctx, m, bad)
		}
		return
	}
	if domain.MeetsCoverageTarget(m) {
		s.met++
		return
	}
	r.printUnmet(m, cataloged)
	if len(cataloged) == 0 {
		return
	}
	s.unmetWithCatalog++
	projected := r.project(ctx, m, cataloged) >= 99.0
	if projected {
		s.projected++
		if r.verbose {
			fmt.Printf("PROJECTED %s %d %s - %s\n", m.CompetitionID, m.ID, m.HomeTeamName, m.AwayTeamName)
		}
	}
	if r.apply && (!r.onlyProjected || projected) {
		if trace, err := r.uc.ResyncMatch(ctx, m, nil); err == nil && trace.LinkedVideoID != nil {
			s.applied++
		}
	}
}

// checkRecall tests title matching against videos already linked: of those in the catalog, how many match again.
func (r *report) checkRecall(
	ctx context.Context, m domain.Match, s *leagueStats,
	channels []string, cataloged []domain.VideoCandidate,
) {
	if m.HighlightVideoID == nil || *m.HighlightVideoID == "" {
		return
	}
	title, err := r.repo.CatalogTitle(ctx, *m.HighlightVideoID)
	if err != nil || title == "" {
		return
	}
	s.linkedInCatalog++
	for _, v := range cataloged {
		if v.VideoID == *m.HighlightVideoID {
			s.recognized++
			return
		}
	}
	if r.verbose {
		fmt.Printf("MISSED %s | %s - %s | %s | %s\n", m.CompetitionID, m.HomeTeamName, m.AwayTeamName,
			title, r.why(ctx, m, channels))
	}
}

// project returns the coverage of the best pair from the linked videos plus the cataloged ones.
func (r *report) project(ctx context.Context, m domain.Match, cataloged []domain.VideoCandidate) float64 {
	enriched, err := r.yt.EnrichCandidateDetails(ctx, cataloged)
	if err != nil {
		return 0
	}
	pair, ok := domain.BestPair(usecases.EligibleCandidates(m, enriched, "PRIMARY"))
	coverage := domain.CombinedWatchabilityPct(m.RegionInfo, m.BackupRegionInfo)
	if ok && pair.CoveragePct > coverage {
		return pair.CoveragePct
	}
	return coverage
}

func (r *report) print() {
	codes := make([]string, 0, len(r.leagues))
	for code := range r.leagues {
		codes = append(codes, code)
	}
	sort.Strings(codes)
	fmt.Println("comp finished linked met>=99 unmet_with_video projected>=99 applied linked_in_catalog recognized")
	total := leagueStats{}
	for _, code := range codes {
		s := r.leagues[code]
		fmt.Println(code, s.finished, s.linked, s.met, s.unmetWithCatalog, s.projected, s.applied, s.linkedInCatalog, s.recognized)
		total.finished += s.finished
		total.linked += s.linked
		total.met += s.met
		total.unmetWithCatalog += s.unmetWithCatalog
		total.projected += s.projected
		total.applied += s.applied
		total.linkedInCatalog += s.linkedInCatalog
		total.recognized += s.recognized
	}
	fmt.Println("TOTAL", total.finished, total.linked, total.met, total.unmetWithCatalog, total.projected, total.applied,
		total.linkedInCatalog, total.recognized)
}
