//go:build integration

package postgres

import (
	"context"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestPostgresMigrationsSecurityLockdownAndArchiveImmutability(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping PostgreSQL L2 integration test")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatalf("connect test postgres: %v", err)
	}
	defer pool.Close()

	// Execute Goose Up sections from 00001 and 00002 migrations idempotently
	for _, mig := range []string{"00001_baseline_schema.sql", "00002_security_lockdown_and_rls.sql"} {
		path := filepath.Join("..", "..", "..", "oracle", "migrations", mig)
		raw, readErr := os.ReadFile(path)
		if readErr != nil {
			t.Fatalf("read migration %s: %v", path, readErr)
		}
		upSQL := extractGooseUpSQL(string(raw))
		if _, execErr := pool.Exec(ctx, upSQL); execErr != nil {
			t.Fatalf("exec migration %s: %v", mig, execErr)
		}
	}

	// Verify archive immutability trigger rejects deleting season < 2026 rows
	_, err = pool.Exec(ctx, `
		INSERT INTO public.matches (id, competition_id, competition_name, utc_date, status, home_team_name, away_team_name, season)
		VALUES (1001, 'PL', 'Premier League', '2025-05-01T15:00:00Z', 'FINISHED', 'Arsenal', 'Chelsea', 2025)
		ON CONFLICT (id) DO NOTHING
	`)
	if err != nil {
		t.Fatalf("insert archive fixture: %v", err)
	}
	_, _ = pool.Exec(ctx, `DELETE FROM public.matches WHERE id = 1001`)

	var count int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM public.matches WHERE id = 1001`).Scan(&count); err != nil {
		t.Fatalf("verify archive row: %v", err)
	}
	if count != 1 {
		t.Fatalf("expected protect_archive_matches trigger to retain archive row, got count=%d", count)
	}

	// Verify web_anon least-privilege enforcement
	tx, err := pool.Begin(ctx)
	if err != nil {
		t.Fatalf("begin tx: %v", err)
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `SET LOCAL ROLE web_anon`); err != nil {
		t.Fatalf("assume web_anon role: %v", err)
	}
	if _, err := tx.Exec(ctx, `SELECT id FROM public.matches LIMIT 1`); err != nil {
		t.Fatalf("web_anon must be allowed SELECT on public.matches: %v", err)
	}
	if _, err := tx.Exec(ctx, `SELECT id FROM public.profiles LIMIT 1`); err == nil {
		t.Fatal("web_anon must NOT be able to read public.profiles PII")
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
