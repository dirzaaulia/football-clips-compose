// fc-verify-highlights re-checks every linked highlight of the active season against the shared criteria
// (official channel, publish time, duration, football title, team match, pair consistency) using live YouTube
// metadata, then writes a dated report. It is read-only and exits 1 when any violation exists.
package main

import (
	"context"
	"flag"
	"log/slog"
	"os"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/adapters/postgres"
	"github.com/dirzaaulia/footballclips/core-go/adapters/youtube"
	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/dirzaaulia/footballclips/core-go/internal/daemon"
)

func main() {
	out := flag.String("out", "docs/HIGHLIGHT_VERIFICATION.md", "Report path (markdown)")
	flag.Parse()
	if err := run(*out); err != nil {
		slog.Error("fc-verify-highlights", slog.String("err", err.Error()))
		os.Exit(2)
	}
}

func run(out string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = os.Getenv("FC_DATABASE_DSN")
	}
	repo, err := postgres.NewRepository(ctx, dsn)
	if err != nil {
		return err
	}
	defer repo.Close()
	yt := daemon.ReconcileQuotaOnce(ctx, youtube.NewClient(os.Getenv("YOUTUBE_API_KEY"), youtube.NewRSSClient(), nil).WithQuotaStore(repo), repo, slog.Default())
	wl, err := repo.GetAllOfficialChannelIDs(ctx)
	if err != nil {
		return err
	}
	yt.SetOfficialChannels(wl)
	audit, units, err := verify(ctx, repo, yt)
	if err != nil {
		return err
	}
	if err := os.WriteFile(out, []byte(renderReport(audit, len(wl), units, time.Now().UTC())), 0o600); err != nil {
		return err
	}
	slog.Info("verification report written", slog.String("path", out), slog.Int("violations", len(audit.Violations)))
	if len(audit.Violations) > 0 {
		os.Exit(1)
	}
	return nil
}

func verify(ctx context.Context, repo *postgres.Repository, yt *youtube.Client) (domain.HighlightAudit, int, error) {
	matches, err := repo.GetAuditMatches(ctx)
	if err != nil {
		return domain.HighlightAudit{}, 0, err
	}
	ids := linkedIDs(matches)
	facts, err := yt.FetchVideoFacts(ctx, ids)
	if err != nil {
		return domain.HighlightAudit{}, 0, err
	}
	a := domain.BuildHighlightAudit(domain.AuditInput{Matches: matches, Facts: facts, IsOfficial: yt.IsOfficialChannel})
	for _, m := range matches {
		if (m.HighlightVideoID == nil || *m.HighlightVideoID == "") && m.LastYouTubeCheck == nil {
			a.NeverSwept++
		}
	}
	return a, (len(ids) + 49) / 50, nil
}

func linkedIDs(matches []domain.Match) []string {
	seen := map[string]bool{}
	var ids []string
	for _, m := range matches {
		for _, id := range []*string{m.HighlightVideoID, m.BackupHighlightVideoID} {
			if id != nil && *id != "" && !seen[*id] {
				seen[*id] = true
				ids = append(ids, *id)
			}
		}
	}
	return ids
}
