# FootballClips Production Cutover & Disaster Recovery Runbook ($0 Tier)

> **Scope**: End-to-end production cutover, backup/restore verification, web/edge deploy, Android Play Store release, and atomic rollback for FootballClips on Oracle VM ARM64, Cloudflare Free, Firebase Spark, Backblaze B2, and Google Play.

---

## 1. Pre-Cutover Checklist & Required Credentials

Verify these environment secrets exist out-of-band (never committed to Git):

| Surface | Required Configuration / Secret |
| :--- | :--- |
| **GitHub Actions (`production` env)** | `ORACLE_SSH_HOST`, `ORACLE_SSH_USER`, `ORACLE_SSH_KEY`, `ORACLE_SSH_KNOWN_HOSTS`, `FIREBASE_SERVICE_ACCOUNT_HIGHLIGHTDATA`, `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `PLAY_SERVICE_ACCOUNT_B64`, `DISCORD_ALERT_WEBHOOK_URL` |
| **Oracle `/home/ubuntu/jarvis/.env`** | `POSTGRES_PASSWORD`, `POSTGREST_AUTHENTICATOR_PASSWORD`, `CLOUDFLARE_TUNNEL_TOKEN`, `FILEBROWSER_ADMIN_PASSWORD`, `API_AUTH_TOKEN`, `BACKUP_AGE_RECIPIENT` (optional), `DISCORD_OPS_WEBHOOK_URL`, `B2_DB_KEY_ID` / `B2_DB_APPLICATION_KEY` / `B2_DB_BUCKET` (plus optional `/home/ubuntu/jarvis/.r2_env`) |
| **Oracle `/opt/fc/.env`** | `DATABASE_URL` (`fc_operations`), `YOUTUBE_API_KEY`, AI gateway tokens, FCM / RevenueCat server secrets, `PORT=8094` |
| **Oracle Monitoring Secret File** | `oracle/monitoring/secrets/discord_webhook_url` (plain webhook URL file mounted into `jarvis-alertmanager`) |
| **Android Local/CI Build Properties** | Keystore + Play creds + `ADMOB_*` IDs (`ADMOB_REWARDED_ID` is optional; omitting it cleanly keeps Rewarded Pro Lab disabled with zero fallback to test ads) |

---

## 2. Oracle VM Infrastructure, Pooling & Monitoring Cutover

All stateful Oracle components are defined in [oracle/docker-compose.yml](file:///d:/Android/Projects/FootballClips/oracle/docker-compose.yml) and [oracle/Caddyfile](file:///d:/Android/Projects/FootballClips/oracle/Caddyfile).

1. **Apply Schema Migrations (`goose`)**:
   - Baseline and hardening migrations reside in `oracle/migrations/00001_baseline_schema.sql` through `00004_official_only_broadcasters_and_fk_hardening.sql`.
   - `protect_archive_matches` enforces immutability on seasons `< 2026`.
2. **Start Core Stack + Observability + Zero-Trust Tunnel**:
   ```bash
   cd /home/ubuntu/jarvis
   docker compose --profile observability --profile tunnel up -d
   ```
   - Verifies `jarvis-postgres` (`127.0.0.1:5432`), `jarvis-pgbouncer` (transaction pool, `MAX_CLIENT_CONN=200`, `DEFAULT_POOL_SIZE=25`, `scram-sha-256`), `jarvis-postgrest` (`:3000`, `web_anon` read-only via `authenticator`), `jarvis-caddy` (`:80`, `:443`, internal `:8080`, metrics `:2020`), `jarvis-prometheus` (`127.0.0.1:9090`), `jarvis-alertmanager` (`127.0.0.1:9093`), `jarvis-postgres-exporter` (`:9187`), and `jarvis-tunnel` (`cloudflared`).
   - Confirm Caddy admin routes (`control.fc.dirzaaulia.com`, `files.fc.dirzaaulia.com`) remain bound exclusively to internal tunnel `:8080` and public `edge.fc.dirzaaulia.com` / `api.fc.dirzaaulia.com` strips `Authorization` & `apikey` on PostgREST reads.
3. **Install Daily Backup & Verify Timer (`03:00 UTC`)**:
   - Install `oracle/systemd/fc-backup.service` and `oracle/systemd/fc-backup.timer`, then `sudo systemctl enable --now fc-backup.timer`.
   - Trigger first backup & restore check manually (`oracle/backup_postgres.sh` -> `oracle/verify_backup_restore.sh`).
4. **Deploy Core-Go Daemon (`fc-daemon`)**:
   - Use `.github/workflows/oracle-deploy.yml` (`workflow_dispatch`, `deploy=true`).
   - Workflow runs `go vet ./...`, `go test -race -count=1 ./...`, cross-compiles `fc-daemon-linux-arm64`, verifies `.sha256`, applies `goose up`, flips `/opt/fc/current` symlink, restarts `systemctl restart fc-daemon`, and probes `http://127.0.0.1:8094/readyz` for 15s (auto-rolling back symlink if `/readyz` fails).

---

## 3. Verified Backup & Disaster Recovery (DR) Drill

Scripts: [oracle/backup_postgres.sh](file:///d:/Android/Projects/FootballClips/oracle/backup_postgres.sh), [oracle/verify_backup_restore.sh](file:///d:/Android/Projects/FootballClips/oracle/verify_backup_restore.sh), [oracle/sync_backblaze.sh](file:///d:/Android/Projects/FootballClips/oracle/sync_backblaze.sh).

- **Backup Contents**:
  - `footballclips_<UTC>.sql.gz` + `.sha256` (`pg_dump` `--no-owner --no-privileges`)
  - `footballclips_globals_<UTC>.sql.gz` + `.sha256` (`pg_dumpall --globals-only`)
  - Optional `age` encryption (`BACKUP_AGE_RECIPIENT`) before replication to Cloudflare R2 and Backblaze B2 (`b2db:${B2_DB_BUCKET}/postgres-dumps`), retaining 14 days locally.
- **Automated Restore Verification (`verify_backup_restore.sh`)**:
  - Verifies `gzip -t` and `sha256sum -c` on `footballclips_latest.sql.gz` and globals.
  - Boots an ephemeral `postgres:16.8-alpine` container (`fc-backup-verify-$$`), restores globals and DB dump with `ON_ERROR_STOP=1`, and asserts `SELECT COUNT(*) FROM public.matches >= 1` and `pg_policies >= 1`.

---

## 4. Web OTT, Cloudflare SEO Worker & Android Play Store Cutover

1. **Web OTT (`web/`)**:
   - Workflow `.github/workflows/web-deploy.yml` runs `npm run lint -- --max-warnings=0`, `npx tsc --noEmit --incremental false`, `npm run test`, `npm run build` (`web/out/`), `npm run budget`, and deploys to Firebase Hosting (`projectId: highlightdata`, `channelId: live`).
   - Verify Consent Mode v2 starts `denied` before user opt-in and telemetry/pSEO routes return HTTP 200.
2. **Cloudflare Dynamic SEO Worker (`cloudflare/seo-meta-worker/`)**:
   ```bash
   cd cloudflare/seo-meta-worker
   npm run typecheck
   npx wrangler deploy
   ```
   - Confirm `/match/:id` returns populated `<meta property="og:image">` with validated 11-char YouTube `hqdefault.jpg` or `/app_icon.png` fallback.
3. **Android App (`.github/workflows/android-release.yml` or `fc-deploy`)**:
   - Local pre-flight MUST pass: `./gradlew checkLineBudget :composeApp:testAndroidHostTest :androidApp:testDebugUnitTest :composeApp:verifyRoborazziAndroidHostTest :composeApp:koverVerify :androidApp:compileReleaseKotlin --offline`.
   - Deploy via `android-release.yml` selecting `track` (`internal` -> `production`) and `update_priority` (`0` silent, `2` flexible prompt, `5` immediate force update), or `fc-deploy --production --priority <0-5>`.
   - Post-release sanity: verify UMP `Privacy Settings` revocation toggle in `InfoScreen`, dynamic paywall terms/privacy links, Glance widget update, and Smart AdBlocker fallback card when Private DNS blocks AdMob.

---

## 5. Post-Cutover Verification, Monitoring & Rollback Triggers

1. **Synthetics & `k6` Load Smoke**:
   - Confirm `.github/workflows/synthetic-uptime.yml` succeeds (probes `fc.dirzaaulia.com/`, `edge.fc.dirzaaulia.com/competitions?limit=1`, `api.fc.dirzaaulia.com/livez`, `/readyz`, `/v1/affiliate/offer?country=US`).
   - Run non-destructive load smoke from `load-tests/k6-read-smoke.js`:
     ```bash
     k6 run load-tests/k6-read-smoke.js
     ```
     Thresholds: `http_req_duration p(95) < 400ms`, `http_req_failed rate < 0.01`.
2. **Prometheus Alert Triggers (`oracle/monitoring/alert_rules.yml`)**:
   - Immediate rollback / incident investigation if Discord `#ops` receives: `FcDaemonDown` (`>2m`), `PostgresDown` (`>1m`), `HighHttp5xxRate` (`>0.05 req/s` for `5m`), `HighApiLatencyP95` (`>2.0s` for `10m`), or `HighlightPipelineStalled` (`>4h` with pending queue).
3. **Rapid Rollback**:
   - **Daemon**: Repoint `/opt/fc/current` to prior `/opt/fc/releases/<sha>` directory and `sudo systemctl restart fc-daemon && curl -fsS http://127.0.0.1:8094/readyz`.
   - **Web**: Roll back active Firebase Hosting release in Firebase Console (`highlightdata`).
   - **Android**: Halt staged Play Console rollout and bump `VERSION_BUILD` forward for a hotfix bundle (`update_priority=5` for critical fixes).

## Daily backup, offsite copy and alerts (current setup)

- `fc-backup.timer` (03:00 UTC) runs `oracle/backup_postgres.sh`, then `oracle/verify_backup_restore.sh`
  restores the dump into a throwaway Postgres container and checks matches, RLS and the `web_anon` role.
- Dumps are copied to a private Backblaze B2 bucket (`B2_DB_BUCKET`, `B2_DB_KEY_ID`, `B2_DB_APPLICATION_KEY`
  in `/home/ubuntu/jarvis/.env`). The bucket uses B2 server-side encryption (SSE-B2), so there is no key to
  manage. Client-side `age` encryption stays off; set `BACKUP_AGE_RECIPIENT` only if you want it.
- Alerts reach Discord through `oracle/fc_notify.sh`: `DISCORD_OPS_WEBHOOK_URL` if set, otherwise the
  daemon's existing bot (`DISCORD_BOT_TOKEN` + `DISCORD_CHANNEL_ID` in `/opt/fc/.env`).
- `fc-healthcheck.timer` runs every 5 minutes and messages Discord once when `fc-daemon` or `/readyz`
  becomes unhealthy, and once when it recovers.
- Install on the VM: copy `oracle/*.sh` to `/opt/fc/oracle/` and `oracle/systemd/*` to `/etc/systemd/system/`,
  then `systemctl enable --now fc-backup.timer fc-healthcheck.timer`.
