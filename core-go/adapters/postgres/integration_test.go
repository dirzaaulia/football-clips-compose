//go:build integration

package postgres

import (
	"context"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/dirzaaulia/footballclips/core-go/domain"
	"github.com/jackc/pgx/v5/pgxpool"
)

func TestPostgresMigrationsSecurityLockdownAndTransactions(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping PostgreSQL L2 integration test")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatalf("connect test postgres: %v", err)
	}
	defer pool.Close()

	applyAllTopLevelMigrations(ctx, t, pool)
	verifyArchiveImmutability(ctx, t, pool)
	verifyWebAnonLeastPrivilege(ctx, t, pool)
	verifyRepositoryTransactions(ctx, t, &Repository{pool: pool})
	verifyHighlightPushLock(ctx, t, &Repository{pool: pool})
}

func applyAllTopLevelMigrations(ctx context.Context, t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	migDir := filepath.Join("..", "..", "..", "oracle", "migrations")
	// Goose creates its version table before the first migration; 00027 revokes writes on it.
	if _, err := pool.Exec(ctx, "CREATE TABLE IF NOT EXISTS public.goose_db_version (id serial PRIMARY KEY)"); err != nil {
		t.Fatalf("create goose version table: %v", err)
	}
	entries, err := os.ReadDir(migDir)
	if err != nil {
		t.Fatalf("read migrations dir: %v", err)
	}
	var names []string
	for _, ent := range entries {
		if !ent.IsDir() && strings.HasSuffix(ent.Name(), ".sql") {
			names = append(names, ent.Name())
		}
	}
	sort.Strings(names)
	if len(names) < 4 {
		t.Fatalf("expected >=4 numbered migrations, found %v", names)
	}
	for _, name := range names {
		raw, readErr := os.ReadFile(filepath.Join(migDir, name))
		if readErr != nil {
			t.Fatalf("read migration %s: %v", name, readErr)
		}
		if _, execErr := pool.Exec(ctx, extractGooseUpSQL(string(raw))); execErr != nil {
			t.Fatalf("exec migration %s: %v", name, execErr)
		}
	}
}

func verifyArchiveImmutability(ctx context.Context, t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	_, err := pool.Exec(ctx, `
		INSERT INTO public.matches (id, competition_id, competition_name, utc_date, status, home_team_name, away_team_name, season)
		VALUES (1001, 'PL', 'Premier League', '2025-05-01T15:00:00Z', 'FINISHED', 'Arsenal', 'Chelsea', 2025)
		ON CONFLICT (id) DO NOTHING
	`)
	if err != nil {
		t.Fatalf("insert archive fixture: %v", err)
	}
	_, _ = pool.Exec(ctx, `DELETE FROM public.matches WHERE id = 1001`)
	_, _ = pool.Exec(ctx, `UPDATE public.matches SET home_score = 9 WHERE id = 1001`)

	var count int
	var score *int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*), MAX(home_score) FROM public.matches WHERE id = 1001`).Scan(&count, &score); err != nil {
		t.Fatalf("verify archive row: %v", err)
	}
	if count != 1 || score != nil {
		t.Fatalf("expected archive row immutable, count=%d score=%v", count, score)
	}
}

func verifyWebAnonLeastPrivilege(ctx context.Context, t *testing.T, pool *pgxpool.Pool) {
	t.Helper()
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatalf("begin tx: %v", err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE web_anon`); err != nil {
		t.Fatalf("assume web_anon role: %v", err)
	}
	if _, err := tx.Exec(ctx, `SELECT id FROM public.matches LIMIT 1`); err != nil {
		t.Fatalf("web_anon must read matches: %v", err)
	}
	if _, err := tx.Exec(ctx, `SELECT id FROM public.profiles LIMIT 1`); err == nil {
		t.Fatal("web_anon must NOT read public.profiles PII")
	}
}

func verifyRepositoryTransactions(ctx context.Context, t *testing.T, repo *Repository) {
	t.Helper()
	_, err := repo.pool.Exec(ctx, `
		INSERT INTO public.matches (id, competition_id, competition_name, utc_date, status, home_team_name, away_team_name, season)
		VALUES (202601, 'PL', 'Premier League', '2026-12-01T15:00:00Z', 'FINISHED', 'Arsenal', 'Chelsea', 2026)
		ON CONFLICT (id) DO NOTHING
	`)
	if err != nil {
		t.Fatalf("insert 2026 match: %v", err)
	}
	if dup, err := repo.ProcessRevenueCatEventTx(ctx, "ev_new", "RENEWAL", "usr_1", 2000, true, true); err != nil || dup {
		t.Fatalf("expected initial rc tx ok, dup=%v err=%v", dup, err)
	}
	if dup, err := repo.ProcessRevenueCatEventTx(ctx, "ev_old", "EXPIRATION", "usr_1", 1000, false, true); err != nil || dup {
		t.Fatalf("expected stale rc tx recorded without error, dup=%v err=%v", dup, err)
	}
	prof, err := repo.GetProfileByID(ctx, "usr_1")
	if err != nil || prof == nil || !prof.IsPremium {
		t.Fatalf("stale out-of-order EXPIRATION must NOT revoke newer RENEWAL: %+v err=%v", prof, err)
	}
	summary, err := repo.CastMatchPollVote(ctx, 202601, "hash_1", "home")
	if err != nil || summary.HomeVotes < 1 {
		t.Fatalf("CastMatchPollVote failed: %+v err=%v", summary, err)
	}
}

// verifyHighlightPushLock proves a match is announced once, and that repairing a linked video never re-arms it.
func verifyHighlightPushLock(ctx context.Context, t *testing.T, repo *Repository) {
	t.Helper()
	exec := func(sql string) {
		if _, err := repo.pool.Exec(ctx, sql); err != nil {
			t.Fatalf("push lock setup: %v", err)
		}
	}
	claim := func(id int64) bool {
		ok, err := repo.ClaimHighlightPush(ctx, id)
		if err != nil {
			t.Fatalf("claim: %v", err)
		}
		return ok
	}
	for _, id := range []string{"202602", "202603"} {
		exec(`INSERT INTO public.matches (id, competition_id, competition_name, utc_date, status, home_team_name, away_team_name, season)
			VALUES (` + id + `, 'PL', 'Premier League', NOW() - INTERVAL '2 hours', 'FINISHED', 'A', 'B', public.active_season())`)
		exec(`UPDATE public.matches SET highlight_video_id = 'first' WHERE id = ` + id)
	}
	if !claim(202602) || claim(202602) {
		t.Fatal("a fresh first link must be claimable exactly once")
	}
	exec(`UPDATE public.matches SET highlight_video_id = NULL WHERE id = 202603`)
	exec(`UPDATE public.matches SET highlight_video_id = 'repaired' WHERE id = 202603`)
	if claim(202603) {
		t.Fatal("a repaired match must never be announced")
	}
	meta := domain.VideoMetadata{VideoID: "spare", Role: "BACKUP"}
	if err := repo.ReplaceMatchBackupHighlight(ctx, 202602, "spare", &domain.RegionInfo{}, meta); err != nil {
		t.Fatalf("replace backup highlight: %v", err)
	}
}

func extractGooseUpSQL(raw string) string {
	downIdx := strings.Index(raw, "-- +goose Down")
	if downIdx > 0 {
		raw = raw[:downIdx]
	}
	markerRx := regexp.MustCompile(`(?m)^--\s*\+goose\s+.*$`)
	return markerRx.ReplaceAllString(raw, "")
}
