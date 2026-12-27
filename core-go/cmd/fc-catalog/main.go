// Command fc-catalog reports, per league, what the official video catalog can add to unfinished highlights,
// and links it with -apply. It never configures FCM, so it cannot notify anyone.
package main

import (
	"context"
	"flag"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/aigw"
	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/internal/daemon"
	"github.com/dirzaaulia/footballclips/core-go/usecases"
)

func main() {
	apply := flag.Bool("apply", false, "link videos instead of only reporting")
	comp := flag.String("comp", "", "limit to one competition code")
	verbose := flag.Bool("missed", false, "list linked videos that title matching does not recognize")
	since := flag.String("since", "", "only matches kicked off on or after this date (YYYY-MM-DD)")
	only := flag.Int64("match", 0, "print the cataloged candidates of one match and exit")
	onlyProjected := flag.Bool("only-projected", false, "with -apply, only link matches whose catalog reaches >=99% worldwide and skip junk replacement")
	flag.Parse()
	level := slog.LevelWarn
	if *only != 0 {
		level = slog.LevelInfo
	}
	logger := slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: level}))
	slog.SetDefault(logger)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Hour)
	defer cancel()
	if err := run(ctx, logger, *apply, *onlyProjected, *verbose, *comp, *since, *only); err != nil {
		logger.Error("[CATALOG_FAILED]", slog.String("err", err.Error()))
		os.Exit(1)
	}
}

func run(ctx context.Context, logger *slog.Logger, apply, onlyProjected, verbose bool, comp, since string, only int64) error {
	repo, err := postgres.NewRepository(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return err
	}
	defer repo.Close()
	tax := youtube.NewTaxonomyRegistry(logger)
	_ = tax.LoadFromDB(ctx, repo)
	client := youtube.NewClient(os.Getenv("YOUTUBE_API_KEY"), youtube.NewRSSClient(), tax).WithQuotaStore(repo).WithShortsProbe(youtube.NewShortsProbe())
	yt := daemon.ReconcileQuotaOnce(ctx, client, repo, logger)
	whitelist, err := repo.GetAllOfficialChannelIDs(ctx)
	if err != nil {
		return err
	}
	yt.SetOfficialChannels(whitelist)
	ai := aigw.NewClient(os.Getenv("AI_GATEWAY_URL"), os.Getenv("AI_GATEWAY_TOKEN"))
	uc := usecases.NewFindHighlightUseCase(yt, ai, repo, logger, false).WithVerifier(daemon.NewVerifier(), repo)
	matches, err := repo.GetSeasonFinishedMatches(ctx)
	if err != nil {
		return err
	}
	r := &report{repo: repo, yt: yt, uc: uc, apply: apply, onlyProjected: onlyProjected, verbose: verbose, leagues: map[string]*leagueStats{}}
	for _, m := range matches {
		if only != 0 {
			if m.ID == only {
				r.inspect(ctx, m)
				return nil
			}
			continue
		}
		if (comp == "" || m.CompetitionID == comp) && !tooOld(m, since) {
			r.visit(ctx, m)
		}
	}
	r.print()
	return nil
}

// tooOld reports whether the match kicked off before the -since date.
func tooOld(m domain.Match, since string) bool {
	if since == "" {
		return false
	}
	from, err := time.Parse("2006-01-02", since)
	return err == nil && m.UTCDate.Before(from)
}
