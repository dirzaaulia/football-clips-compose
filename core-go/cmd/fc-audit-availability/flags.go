package main

import (
	"flag"
	"log/slog"
	"os"
)

func parseAuditFlags() auditConfig {
	phase := flag.String("phase", "all", "Execution phase: audit | backfill | all")
	season := flag.String("season", "active", "Season scope: active | archive (archive requires --archive-audit)")
	archiveAudit := flag.Bool("archive-audit", false, "Explicit owner-requested audit that may touch immutable archive seasons")
	quotaBudget := flag.Int("quota-budget", 30000, "Maximum YouTube API quota units for this run")
	limit := flag.Int("limit", 0, "Optional cap on matches processed in backfill phase (0 = unlimited)")
	dryRun := flag.Bool("dry-run", false, "Log actions without writing to PostgreSQL")
	force := flag.Bool("force", false, "Re-check matches already stamped with backup_audited_at or marked terminal/exhausted (spends quota)")
	backupsOnly := flag.Bool("backups-only", false, "Skip missing-primary rows and focus exclusively on complementary backups/upgrades")
	flag.Parse()
	scope := resolveSeasonScope(*season, *archiveAudit)
	return auditConfig{
		phase:       *phase,
		season:      scope,
		quotaBudget: *quotaBudget,
		limit:       *limit,
		dryRun:      *dryRun,
		force:       *force,
		backupsOnly: *backupsOnly,
	}
}

// resolveSeasonScope keeps archive seasons immutable: only an explicit --archive-audit run may include them.
func resolveSeasonScope(season string, archiveAudit bool) string {
	switch {
	case season == "archive" && !archiveAudit:
		slog.Error("archive seasons are immutable; pass --archive-audit only for an owner-requested audit")
		os.Exit(2)
	case season == "all" && !archiveAudit:
		return "active"
	case season == "2026":
		return "active"
	}
	return season
}
