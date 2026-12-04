# ARIA Multi-Agent Enterprise Standard ($0 Cost-Tier)

Boot guide for `D:\Projects\ARIA` on **FootballClips** (`Go + Next.js + KMP`). Playbook: `blueprint/aria/ENTERPRISE_PLAYBOOK.md`. Cutover: `docs/PRODUCTION_CUTOVER_RUNBOOK.md`.

## 1. Non-Negotiable Invariants ($0 Tier)
- **$0 Infra**: Oracle VM (PG16 + PgBouncer + PostgREST + Caddy + Prometheus/Alertmanager) & GitHub Free only; zero paid SaaS.
- **Budgets**: Max `250`L/file (`300` ceiling), `150`L/VM, `100`L/Go `main.go`, `40`L/func (`ENG008`). Zero wildcards, emojis, spinners, PEM/AKIA, `.ifBlank` TEST ads (`ENG010`), or unpinned actions (`ENG009`).
- **Security**: Seasons `< 2026` immutable. Clients read via `web_anon`; mutations/polls/crashes/affiliate hit `fc-daemon`.
- **Data Feasibility**: Verify upstream API fields before building features; zero fake coords, fake stats, or mock configs (`ENG010`).

## 2. Canonical Manifests & Roles
- Policy: `policy.yaml` (`.eng-gate-func-baseline.json`) | Rules: `AGENTS.md` (mirrors: `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`)
- Blueprint: `.agents/blueprint.json` | Constitution: `blueprint/core/constitution.yaml` | Contracts: `openspec/`
- **5 Roles**: `Spec Architect` -> `Implementer` -> `Security Auditor` -> `QA Gatekeeper` -> `Release Maintainer`.

## 3. L0–L4 Verification & Office Bootstrap
- **L0 Policy**: `cd core-go && go run ./cmd/eng-gate check --root .. && go run ./cmd/eng-gate sync-agents --check --root ..`
- **L0 Baseline**: `cd core-go && go run ./cmd/eng-gate update-baseline --root ..` (ratchet only)
- **L1 OpenSpec**: `cd core-go && go run ./cmd/eng-gate verify-openspec --root ..`
- **L2 Go**: `cd core-go && go vet ./... && go test -race -count=1 ./... && go build ./...`
- **L3/L4 Web**: `cd web && npx eslint . --max-warnings=0 && npx tsc --noEmit --incremental false && npm test -- --run && npm run build && npm run budget`
- **L3/L4 Android**: `./gradlew :composeApp:compileAndroidMain :androidApp:compileReleaseKotlin :composeApp:testAndroidHostTest :androidApp:testDebugUnitTest :composeApp:verifyRoborazziAndroidHostTest :composeApp:koverVerify checkLineBudget --offline`
- **L4 UI E2E**: `cd web && npx playwright test` (Playwright UI verification required for every UI/canvas edit).
- **Office Init**: `blueprint/starter-pack/init-blueprint.ps1` / `init-blueprint.sh`
