# ARIA $0 Industry-Grade Enterprise Engineering Playbook

> **Canonical Reference for `D:\Projects\ARIA`, FootballClips (`Go 1.23 + PostgreSQL 16 + Next.js 16 + Compose Multiplatform`), and Portable Office Repositories.**
> Strictly `$0` cost-tier: zero paid APM, zero managed SaaS databases, zero per-seat CI scanners.

---

## 1. Architecture Blueprint ($0 Polyglot Topology)

| Layer | Technology Stack | Security & Scaling Pattern | Cost Tier |
| :--- | :--- | :--- | :--- |
| **Edge & CDN** | Cloudflare Proxy + `cloudflare/seo-meta-worker` | Edge caching (`cacheTtl: 180`), `HTMLRewriter` OpenGraph streaming, fail-open `3500ms` timeout | `$0` (CF Free) |
| **Reverse Proxy** | Caddy 2.9 (`oracle/Caddyfile`) | Auto TLS, strict CORS allowlist, HSTS/`nosniff`/`DENY`, `-Authorization`/`-apikey` header strip on PostgREST | `$0` |
| **Data & Pool** | PostgreSQL 16.8 + PgBouncer 1.23 | `transaction` pool mode (`200` max client, `25` pool size), `scram-sha-256`, `web_anon` read-only + `fc_operations` + `protect_archive_matches` (`season < 2026` immutable) | `$0` (Oracle ARM64) |
| **Backend & API** | Go 1.23+ Hexagonal (`core-go/`) | `fc-daemon` systemd service (`MemoryMax=1G`, `WatchdogSec=60s`), `60s` live sync, `2m` highlights, `30m` Shorts, `6h` standings, `/livez`, `/readyz`, `/metrics`, `/v1/affiliate/offer` | `$0` |
| **Web OTT & Telemetry** | Next.js 16 Static Export + React 19 (`web/`) | pSEO routes + JSON-LD, Consent Mode v2 (`denied` default), Obsidian 2D Pitch/Momentum canvas, bundle budget gate (`web/scripts/check-bundle-budget.mjs`) | `$0` (Firebase Spark) |
| **Mobile Native** | Compose Multiplatform (SDK 37, `composeApp/` + `androidApp/`) | Clean MVI, Koin DI, Dynamic Playwall, UMP revocation, Private-DNS AdBlocker fallback (`FirstPartyFallbackAdCard`), Glance Widget, R8 + Baseline Profile | `$0` |
| **Observability & DR** | Prometheus v3.2 + Alertmanager v0.28 + `postgres-exporter` | Scrapes `:8094/metrics`, `:2020/metrics`, `:9187`; Discord alerts (`send_resolved: true`); daily `03:00 UTC` `pg_dump` + SHA-256 + `postgres:16.8-alpine` restore drill + R2 / Backblaze B2 copy | `$0` |

---

## 2. L0–L4 Automated Quality Pyramid

Every change passes all five gates before merge or release. Neither humans nor ARIA subagents may bypass a failing gate with `continue-on-error`.

### L0 — Policy Engine (`eng-gate`) & PreToolUse Hooks
- **PreToolUse Guardrails (`.agents/hooks.json` -> `.agents/scripts/check_line_limit.py`)**: Blocks unsafe writes before they touch disk (`> 250L` file ceiling, `> 150L` ViewModels, `> 100L` `core-go/cmd/*/main.go`, PEM private keys, `AKIA...` keys, unguarded `.ifBlank` release test ad fallbacks).
- **Policy Rule Matrix (`policy.yaml` + `core-go/internal/enggate`)**:
  - `ENG001`: File line budget (`<= 250L`; `<= 150L` ViewModels; `<= 100L` Go `cmd/*/main.go`).
  - `ENG002`: Forbidden legacy host/secret literals.
  - `ENG003`: Zero wildcard imports (`import foo.*`).
  - `ENG004`: Zero circular progress spinners (`CircularProgressIndicator`, `animate-spin`) — 1:1 structural shimmer skeletons only.
  - `ENG005`: Zero raw Unicode emojis in production UI — vector icons only.
  - `ENG006`: Agent instruction mirror sync (`AGENTS.md` == `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`).
  - `ENG007`: OpenSpec specification, YAML, and JSON Schema contract validation.
  - `ENG008`: Function length ratchet (`<= 40L` per function across Go AST, Kotlin, TypeScript/TSX via `.eng-gate-func-baseline.json` — zero new `> 40L` functions, zero growth of grandfathered entries).
  - `ENG009`: Full 40-char commit SHA pinning on every third-party `uses:` step in `.github/workflows/*.yml` and `blueprint/starter-pack/templates/*.yml`.
  - `ENG010`: PEM private keys, `AKIA` access key literals, and unguarded Kotlin `.ifBlank { AdConfiguration.TEST_* }` fallbacks.
- **Commands**:
  - `cd core-go && go run ./cmd/eng-gate check --root ..`
  - `cd core-go && go run ./cmd/eng-gate check --format sarif --root ..`
  - `cd core-go && go run ./cmd/eng-gate update-baseline --root ..` (only when intentionally locking after refactoring)

### L1 — Spec-Driven Development & Frozen Contracts (`OpenSpec`)
- Living specs live in `openspec/specs/{backend,telemetry,android,web}/spec.md`.
- Multi-stack DTO shapes live in Draft 2020-12 schemas (`openspec/specs/contracts/*.schema.json`) paired with golden fixtures (`openspec/specs/contracts/fixtures/*.json`).
- **Command**: `cd core-go && go run ./cmd/eng-gate verify-openspec --root ..`

### L2 — Backend Static Analysis, Race Tests & PostgreSQL Integration
- **Command**: `cd core-go && go vet ./... && go test -race -count=1 ./... && go build ./...`
- Integration suite exercises PostgreSQL 16 migrations (`oracle/migrations/`), least-privilege `web_anon` RLS boundaries, `protect_archive_matches` immutability triggers, and `domain/` + `espn` replay parity.

### L3 — Web & Mobile Unit, A11y, Visual Snapshot & Coverage Gates
- **Web OTT**: `cd web && npx eslint . --max-warnings=0 && npx tsc --noEmit --incremental false && npm test -- --run`
- **Android / KMP**: `./gradlew :composeApp:compileAndroidMain :androidApp:compileDebugKotlin :androidApp:compileReleaseKotlin :composeApp:testAndroidHostTest :androidApp:testDebugUnitTest :composeApp:verifyRoborazziAndroidHostTest :composeApp:koverVerify checkLineBudget --offline`
- Enforces Kover `minBound(30)` coverage and Roborazzi screenshot regression diffs.

### L4 — Build Budgets, E2E, Security & Load Smoke
- **Web Static Export & Bundle Budget**: `cd web && npm run build && npm run budget` (enforces `<= 260KB` max initial chunk, `<= 900KB` initial total JS, `<= 3100KB` total JS, `<= 240KB` CSS, `<= 200KB` HTML, zero `echarts`).
- **Continuous Security (`.github/workflows/security.yml`)**: Gitleaks, Trivy FS scan, CodeQL, `govulncheck`, `npm audit`.
- **Synthetics & Load**: `.github/workflows/synthetic-uptime.yml` (15m probes) and `load-tests/k6-read-smoke.js` (`p(95)<400`, `rate<0.01`).

---

## 3. ARIA 5-Role Autonomous Execution Protocol

When `D:\Projects\ARIA` orchestrates multi-agent work inside any repo carrying `.agents/blueprint.json`:

1. **Spec Architect**:
   - Reads `openspec/project.yaml`, relevant `openspec/specs/*/spec.md`, and `openspec/specs/contracts/*.schema.json`.
   - Proposes changes under `openspec/changes/<change-id>/` before implementation begins; updates JSON Schema + fixture first whenever an API payload changes.
2. **Implementer**:
   - Works within clean layering (Domain zero-framework imports -> UseCases -> Adapters / Presentation).
   - Splits oversized functions/files early (e.g., `@Immutable` state holders, dedicated helper modules) so `ENG001` and `ENG008` pass without growing `.eng-gate-func-baseline.json`.
3. **Security & Privacy Auditor**:
   - Confirms UMP/Consent Mode v2 defaults (`denied` before consent, revocable in UI), zero release test ad IDs, least-privilege DB roles (`web_anon` read-only vs Gateway writes), webhook/OIDC verification, and SHA-40 workflow pins (`ENG009`, `ENG010`).
4. **QA & Performance Gatekeeper**:
   - Executes L0–L4 checks after the final edit; never extrapolates partial or stale test runs.
   - Verifies Roborazzi snapshots, Kover bounds, bundle budgets, and Playwright/axe checks.
5. **Release & Sync Maintainer**:
   - Keeps `AGENTS.md` authoritative and runs `go run ./cmd/eng-gate sync-agents --root ..` so `CLAUDE.md`, `.cursorrules`, and `.github/copilot-instructions.md` stay identical.
   - Follows atomic rollout & rollback runbooks (`docs/PRODUCTION_CUTOVER_RUNBOOK.md`).

### Failure Recovery Loop for ARIA Bots
- **PreToolUse Hook Block**: Decompose file/function immediately or remove unsafe secret/test-ID fallback; never bypass hooks.
- **`ENG008` Ratchet Violation**: Extract cohesive helper functions (`<= 40L` each) rather than bumping baseline counts.
- **Roborazzi Diff**: Inspect whether layout margins/state actually changed; only record updated goldens when UI changes are intentional and reviewed.
- **Cutover `/readyz` Failure**: Trigger automatic symlink rollback (`/opt/fc/current` -> previous release) before inspecting logs.

---

## 4. Adopting This Standard in External / Office Repositories (10 Minutes)

Boostrap any new Go, Next.js, Android/KMP, or polyglot repository from `blueprint/starter-pack/`:

1. **Scaffold Governance Files**:
   - Windows:
     ```powershell
     powershell -ExecutionPolicy Bypass -File blueprint\starter-pack\init-blueprint.ps1 -TargetDir "C:\path\to\office-repo" -ProjectName "OfficeApp" -Stack "polyglot"
     ```
   - Linux / macOS:
     ```bash
     bash blueprint/starter-pack/init-blueprint.sh /path/to/office-repo "OfficeApp" polyglot
     ```
2. **Customize `policy.yaml`**:
   - Set `scan_roots` and `extensions` to match the office repo's directories (`.go`, `.kt`, `.ts`, `.tsx`).
   - Add legacy host/domain/secret literals to `forbidden_literals`.
3. **Establish Zero-Regression Ratchet Baseline**:
   - If adopting on an existing brownfield repo with legacy long functions, copy `core-go/cmd/eng-gate` + `core-go/internal/enggate` (or run `eng-gate` remotely) and execute `eng-gate update-baseline --root <repo>` so legacy functions cannot grow while all new code strictly respects `<= 40L`.
4. **Wire GitHub Actions & ARIA Auto-Discovery**:
   - Verify generated `.github/workflows/ci.yml` and `security.yml` pass `ENG009` (40-char SHA pins) and repo-specific tests.
   - Commit `.agents/blueprint.json`, `ARIA.md`, `policy.yaml`, `AGENTS.md` (and mirrors), and `openspec/` so any ARIA agent or coding assistant boots immediately with full L0–L4 guardrails.
