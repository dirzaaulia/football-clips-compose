# Backend Specification (`core-go/`)

## Purpose
Defines the autonomous Golang 1.23+ micro-daemon (`fc-daemon`), PostgreSQL 16 + PostgREST persistence contracts, ESPN ingestion, YouTube highlight discovery, and Shorts pipeline invariants.

## Requirements

### Requirement: Autonomous Daemon Cycles
The `fc-daemon` process on Oracle VM ARM64 MUST execute scheduled synchronization cycles with strict context timeouts:
- **Live & Upcoming Score Sync**: Every `60s` (`45s` timeout) across all active competitions resolved dynamically from PostgreSQL `competitions` (falling back to `fallbackComps`).
- **Highlight Discovery**: Every `2m` (`120s` timeout) for `FINISHED` matches under 4-tier quota guardrails (Tier 1: 30m, Tier 2: 2h, Tier 3: 6h, Tier 4: 24h; 60,000 units/day quota).
- **Shorts Discovery & Pruning**: Every `30m` (`120s` timeout) across active `supported_clubs` and broadcaster/league channels.
- **Standings Sync**: Every `6h` (`90s` timeout) across all active league/hybrid/group-cup competitions.

### Requirement: Highlight Embeddability Soft-Preference & Scoring Hierarchy
Match highlights use a **Soft Preference** model (distinct from the Shorts hard gate) so official worldwide highlights remain watchable even when club channels disable external embeds:
1. Deterministic scoring (`scoreDeterministicCandidate`) awards `+25.0` for `IsEmbeddable == true`, alongside `WatchabilityPct`, `+15.0` target market reach, `+20.0`/`+10.0` channel tier authority, and `+10.0`/`-15.0` duration bounds.
2. `filterPlayableEmbeds` (used in both discovery and `ResyncMatch`) probes `/embed/{videoID}` and demotes unplayable embeds via `IsEmbeddable = false` without hard-rejecting official worldwide fallbacks.
3. `IsOptimalHighlight` requires `Tier == 1 && IsEmbeddable && DurationSeconds >= 180 && !HasBlockedCountries`.
4. `IsBetterHighlight` upgrades a stored non-embeddable highlight (`RegionInfo.Embeddable == false`) to an embeddable candidate whenever `newWW >= currWW - 5.0`.

### Requirement: 100% Embeddable & Region-Playable Shorts Gate
Every Short persisted to `football_shorts` MUST pass all verification gates in `shorts_embeddability.go`:
1. Vertical short-form verification via title or `HEAD https://www.youtube.com/shorts/{videoID}` (`HTTP 200`).
2. Commercial spam & non-action filler rejection (`highlights`, `press conference`, `interview`, `podcast`, `vlog`, etc.).
3. YouTube Data API v3 `videos.list` (`part=status,contentDetails`) verification: `status.embeddable == true`, `WatchabilityPct >= 50.0%`, and `DurationSeconds <= 180` (with `oEmbed` fallback if API key is absent).
4. Live `/embed/{videoID}` HTML playability probe confirming absence of `UNPLAYABLE`, `LOGIN_REQUIRED`, `errorScreen`, and external playback disablement markers.
5. Rolling 30-day TTL pruning and 3,000-item capacity cap (`PruneStaleShorts`).

### Requirement: Single Goal Clips Are Not Match Highlights
A video titled as one goal (`Golo ...`, `GOAL: ...`, `... golü`) MUST be rejected by the highlight title taxonomy (`single_goal_clip_global`, no positive-highlight override) and replaced by a full match highlight; when none exists the match stays without a highlight.

### Requirement: Historical Archive Immutability & Lean DB
- Records with `season < 2026` MUST remain immutable (protected by PostgreSQL trigger `protect_archive_matches`).
- Tactical boxscores, formations, statistics, and editorial stories MUST be streamed on-demand from ESPN API and never persisted to PostgreSQL `matches`.

### Requirement: Production Gateway, Pooling & Affiliate Fallback (Phase 5)
- Database connections SHOULD route through PgBouncer transaction/session pooling on Oracle VM.
- The `fc-daemon` HTTP gateway MUST expose `/livez` (process liveness), `/readyz` (PostgreSQL connectivity readiness), `/metrics` (Prometheus exposition on `:8094`), `GET /v1/geo` (`CF-IPCountry` ISO-2 country lookup without hardcoded defaults), and `GET /v1/affiliate/offer` conforming strictly to `openspec/specs/contracts/affiliate-offer.schema.json`.
- `/v1/admin/*` endpoints MUST authorize only `ADMIN_API_TOKEN`, verified Cloudflare Access JWTs, or verified Google `fc-session` Bearer JWTs whose email matches `ADMIN_ALLOWED_EMAILS`.
- Zero-trust admin surfaces (`control.fc.dirzaaulia.com`, `db.fc.dirzaaulia.com`, `files.fc.dirzaaulia.com`) MUST bind strictly to internal tunnel port `:8080`, never public `:80`/`:443`, and `cors_allowed` MUST enforce strict production origins only.

### Requirement: Verified Daily Disaster Recovery & Atomic Rollback
- Daily `03:00 UTC` systemd timer (`oracle/systemd/fc-backup.timer`) MUST execute `oracle/backup_postgres.sh` (gzipped DB + globals dumps with `.sha256` manifests, optional `age` encryption, and offsite replication via R2 / Backblaze B2 in `oracle/sync_backblaze.sh`) followed immediately by `oracle/verify_backup_restore.sh` restoring into an ephemeral `postgres:16.8-alpine` container and verifying `matches >= 1` and `pg_policies >= 1`.
- Daemon deployments (`.github/workflows/oracle-deploy.yml`) MUST verify artifact SHA-256 checksums, apply `goose` migrations, atomically flip `/opt/fc/current`, and automatically roll back to the previous target if `/readyz` fails within 15s.

### Requirement: Official-Channel-Only Highlight Linking
The highlight pipeline SHALL link only videos whose channel is in the official whitelist (competition and backup channels, supported-club channels, active broadcasters). Unofficial channels MUST be rejected even when a match has a geo or embed deficit, is a cup match, or has no primary. Backups MUST come from a tiered official channel. When no official playable video exists the outcome SHALL be `[NOT FOUND]`. `ClearDeadMatchVideos` SHALL also drop the matching `highlight_videos` entries and SHALL only touch season >= 2026.

#### Scenario: Unofficial channel with geo deficit
- **WHEN** the only embeddable candidate for a match comes from a channel outside the whitelist
- **THEN** it is not linked as primary or backup

### Requirement: Best-Pair Country Coverage and Quota-Aware Cutoff
The pipeline SHALL rank official complementary candidates by combined country coverage of primary + backup first (`domain.RankComplementary`), then embeddable, then official tier, then duration, and link the best AI-accepted candidate as the backup column. Country coverage has priority over embeddability; the optimum is >= 99% of countries with an embeddable video.
A match with a linked primary that has no geo deficit and no embed deficit SHALL be terminal (`Match.IsCoverageComplete`) and MUST NOT be searched again. When no quality candidate is found via RSS, discovery SHALL scan every relevant official channel's uploads playlist (1 quota unit per 50 videos, cached per channel for 20 minutes, up to 4 pages) back past kickoff; when all channels were scanned that far, the paid `search.list` MUST NOT run because it cannot surface any additional official video. Audit and backfill tools MUST skip terminal or exhausted matches unless `--force` is given.

#### Scenario: Channels fully scanned
- **WHEN** every official channel of a match has been scanned back past its kickoff and no quality highlight exists
- **THEN** no `search.list` call is made and the match stays on the staged cooldown schedule

### Requirement: Dynamic Active Season and Immutable Archive
The active season SHALL come from one source, `public.app_config` key `active_season` exposed as SQL function `public.active_season()` and loaded into `domain.SetActiveSeason` at startup. Every season boundary in SQL and Go MUST use it instead of a literal year. Seasons before the active season are the immutable archive (the `protect_archive_matches` trigger blocks deletes and core-metadata changes) and MUST NOT be modified by pipelines, backfills or audits unless the owner explicitly requests a change or an archive audit. Rolling over to the next season SHALL only require updating the config row.

#### Scenario: Season rollover
- **WHEN** `active_season` is changed from 2026 to 2027
- **THEN** all 2026 rows become archive without any code change

### Requirement: Unified Team-Name Matching
All title-to-team matching MUST use `domain.TeamMatchesTitle` (diacritic folding, transliteration folding such as Olympiakos/Olympiacos, alias table `domain/teamnames_data.go`, and `supported_clubs.short_name` aliases registered at startup). Titles about other sports MUST be rejected (`domain.IsNonFootballTitle`). Window-based candidates (official uploads after the final whistle whose title omits both team names) MUST NOT contradict the match scoreline (`domain.TitleScoreConflicts`).

### Requirement: Linked Highlight Invariants, Write Gate and Rejection Trace
`domain.CheckLinkedVideo` and `domain.CheckMatchLinks` are the single definition of the criteria a linked highlight must satisfy (official channel, published at or after kickoff+30m, duration 45..2400s, football title, team match unless a Tier 1 channel, no primary/backup duplication, consistent `highlight_videos`). Every primary and backup link MUST pass `CheckLinkedVideo` immediately before it is persisted; failures are logged as `[GATE_REJECTED]`. Every `[NOT FOUND]` waterfall trace MUST carry a structured `reason` (`NO_CANDIDATES`, `REJECTED_AI`, `REJECTED_VALIDATION:<rule>`, `ERROR:<stage>`). `fc-audit-coverage` reports per-competition pair coverage with these reasons and, with `--assert`, fails when a linked video breaks the criteria.

### Requirement: Daily Highlight Audit and Alerting
The daemon SHALL run `[DAILY_AUDIT]` every 24h and at boot: it resolves every linked primary/backup of the active season through `videos.list` (1 quota unit per 50 ids), judges each with `domain.BuildHighlightAudit` (official channel by real channel id, publish time, duration, football title, team match, structural consistency), measures per-competition pair coverage and the number of finished matches past the 72h grace period that were never swept, stores the result in `worker_events` (`DAILY_AUDIT`, level `WARN` when anything is off) and posts a Discord alert when any criterion is violated, fewer than 80% of eligible matches have a highlight, or a match was never attempted. Archive-season backfill in the daemon cycle and in `fc-audit-availability` MUST stay disabled unless the owner opts in (`ARCHIVE_BACKFILL_ENABLED=true`, `--archive-audit`).

### Requirement: Primary + Backup Pair Is the Coverage Unit
Only `highlight_video_id` and `backup_highlight_video_id` reach the player, so coverage, `OPTIMAL_LINKED` and the cutoff MUST be computed over that pair, never over extra `highlight_videos` entries. When a backup is already linked, an official candidate that raises pair coverage by more than 0.5 percentage points (or keeps coverage while replacing a non-embeddable pair with an embeddable one) SHALL replace it (`ReplaceMatchBackupHighlight`, active season only, AI-verified and write-gated).

### Requirement: Audit Auto-Repair of the Active Season
`[DAILY_AUDIT]` SHALL repair what it proves wrong on the active season (disable with `AUDIT_AUTOREPAIR=false`, at most 300 per run): videos violating official-channel, publish-time, duration, football-title or team-match rules are unlinked so the pipeline re-searches, primary==backup drops the backup, and `highlight_videos` is re-synced to the linked columns. Archive seasons are never repaired.

### Requirement: Dated Highlight Verification Report
`fc-verify-highlights` SHALL re-check every linked active-season highlight with live `videos.list` metadata against the shared invariants, exit non-zero on any violation, and write `docs/HIGHLIGHT_VERIFICATION.md` with the run date, result, per-competition coverage and the violation list. The report MUST be regenerated after each whitelist migration or backfill.

### Requirement: Live Shorts Engagement Stats
- `football_shorts.like_count`/`view_count` MUST come from `videos.list part=statistics,status`, refreshed every 6 hours for Shorts inside the 30-day retention window (`RefreshShortStats`, `[SHORTS_STATS_REFRESH]`), and stamped with `stats_updated_at`.
- A hidden like count is stored as `NULL`, never `0`. Shorts YouTube no longer serves publicly are deleted.
- Clients MUST show likes only when `like_count > 0` and `stats_updated_at` is under 24 hours old.

### Requirement: Persistent YouTube Quota Accounting
- Daily quota usage MUST persist in `public.quota_usage_daily` (Pacific day) so daemon restarts never reset it; persistence failures log `[QUOTA_PERSIST_ERROR]`.
- Every CLI tool that calls the YouTube API MUST attach `WithQuotaStore` so its usage counts toward the same daily total.

### Requirement: Anonymous Role Is Read-Only on Operational Tables
`web_anon` MUST NOT hold INSERT/UPDATE/DELETE on matches, competitions, supported clubs, broadcasters, standings, shorts, articles, app config, taxonomy or telemetry tables; writes go through the Go API or daemon (`fc_operations`).

### Requirement: Highlight Queue Eligibility and Weekly Priority
The pipeline SHALL use one eligibility rule (`domain.IsHighlightDue`) for the queue: the match needs work, its cooldown expired, and primary plus backup do not yet reach 99% of countries with an embeddable video. Due matches are ordered newest telemetry week first (days 1-7, 8-14, 15-21, 22-28, 29-end), then missing link, country gap, upgrade. The 8-sweep cap SHALL NOT apply within 72 hours of kickoff or to the running and previous week. Each cycle logs `[WEEK_COVERAGE]` for those two weeks.

#### Scenario: Recent geo locked match
- **WHEN** a match of the running week has only a region locked primary
- **THEN** it is queued ahead of older weeks, and entries that can never be processed take no queue slot

### Requirement: Candidate Verification and Pair Safety
Primary candidates SHALL be verified one by one, widest coverage first, so one rejection does not end the search. A replacement SHALL NOT reduce the countries covered by primary plus backup; the old primary moves to the backup column when it complements better. Completion is computed from those two columns only.

### Requirement: Targeted WebSub Recheck
A pushed upload whose title contains "highlight" and both team names of an unmet match younger than 72 hours SHALL trigger that match immediately, ignoring its cooldown, at most once per video.

### Requirement: One Highlight Push per Match
The "Highlights Ready" push SHALL be sent only when a match gets its first highlight; replacing or upgrading the video sends nothing.

### Requirement: Highlight Coverage Is The Product Priority
The pipeline SHALL rank country coverage before embeddability and source quality, and SHALL treat a match as complete when primary plus backup are watchable in at least 99 percent of countries.

#### Scenario: Wider non-embeddable pair beats a narrower embeddable one
- **WHEN** one official pair covers more countries than another
- **THEN** the wider pair is kept even if it cannot be embedded

### Requirement: Highlight Push Lock
A highlight push SHALL be sent at most once per match, only for a match that kicked off within 48 hours, and only from the live pipeline. Any later change to a linked video, including audits, repairs and manual SQL, SHALL NOT produce a push.

#### Scenario: Repaired match is linked again
- **WHEN** an audit unlinks a video and the pipeline links another one
- **THEN** no push is sent

### Requirement: Database Channel Registry
Competition feeds, official channels, per-season channel assignments and team aliases SHALL be read from PostgreSQL and reloaded without a deploy.

#### Scenario: Rights change between seasons
- **WHEN** an assignment ends at one season and another starts at the next
- **THEN** each match uses the channels of its own season


### Requirement: YouTube Is The Only Source Of Country Limits
The pipeline SHALL take country restrictions only from YouTube `contentDetails.regionRestriction`. A video without a restriction SHALL be stored as available worldwide; broadcaster rights recorded on a channel assignment SHALL NOT narrow it.

#### Scenario: Unrestricted broadcaster upload
- **WHEN** an official broadcaster video has no `regionRestriction`
- **THEN** its stored watchability is 100%

### Requirement: Coverage Is Measured On The Whole Video Set
A match SHALL keep up to 8 highlight videos (primary, backup, alternates in `match_videos`, mirrored to `matches.highlight_videos` and `matches.alt_videos`). The target of 99% of countries SHALL be measured on the union of the set (`MeetsCoverageTarget`). Alternates SHALL be chosen greedily by newly opened countries (at least 3), come from the catalog without extra YouTube search, and SHALL NOT trigger a push notification.

#### Scenario: Two regional videos do not reach 99%
- **WHEN** the primary and backup together open fewer than 99% of countries and the catalog holds a video that opens at least 3 more
- **THEN** that video is stored as an alternate and no notification is sent

### Requirement: Positive Evidence Before Linking
A video SHALL be linked only with positive evidence it is a full match highlight: a league or rights-holder upload with a highlight keyword or a team-versus-team title, or a `full_highlight` verdict from the video verifier. Shorts, interviews, single-goal clips and round recaps SHALL be rejected, and an audit SHALL NOT cut an existing link only because the verifier is busy or unsure.

#### Scenario: Club interview upload
- **WHEN** a club channel upload has no highlight keyword and no verdict
- **THEN** it is not eligible to be linked
