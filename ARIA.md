# ARIA Multi-Agent Enterprise Standard ($0 Cost-Tier)

Boot guide for `D:\Projects\ARIA` bots on **FootballClips** (`Go + Next.js + KMP`).

## 1. Non-Negotiable Invariants ($0 Tier)
- **$0 Infra**: Oracle VM (PostgreSQL 16 + PostgREST + Caddy + Prometheus + Alertmanager) and GitHub Free only; zero paid SaaS/APM.
- **Code Budgets**: Max `250` lines/file (`300` hard ceiling), `150` lines/ViewModel, `100` lines/Go `cmd/*/main.go`, `40` lines/function. Zero wildcard imports, raw emojis, circular spinners, hardcoded secrets/IPs, or untyped `map[string]any` domain bags.
- **Security**: Archive seasons `< 2026` immutable. Clients read via `web_anon`; writes/polls/crashes/verify hit `core-go` Gateway.

## 2. Canonical Manifests
- Policy: `policy.yaml` | Full Rules: `AGENTS.md` (mirrored to `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`)
- Blueprint: `.agents/blueprint.json` | Constitution: `blueprint/core/constitution.yaml`
- Contracts: `openspec/specs/contracts/*.schema.json` + `fixtures/*.json`

## 3. ARIA 5-Role Topology
1. **Spec Architect**: Owns `openspec/` specs & JSON Schemas before coding.
2. **Implementer**: Ships layered code under `.agents/hooks.json` limits.
3. **Security Auditor**: Verifies RLS, UMP consent, billing & 3-stack parity.
4. **QA Gatekeeper**: Runs L0-L4 gates before any commit or handoff.
5. **Release Maintainer**: Syncs agent rules via `eng-gate sync-agents`.

## 4. Verification & Office Bootstrap (L0-L4)
- **L0/L1**: `cd core-go && go run ./cmd/eng-gate check --root .. && go run ./cmd/eng-gate verify-openspec --root ..`
- **L2 Go**: `cd core-go && go vet ./... && go test -race -count=1 ./...`
- **L3/L4 Web**: `cd web && npm run lint -- --max-warnings=0 && npx tsc --noEmit --incremental false && npm run test && npm run build && npm run budget`
- **L3 Android**: `./gradlew :composeApp:testAndroidHostTest :androidApp:testDebugUnitTest checkLineBudget`
- **Office Repo Init**: `powershell -ExecutionPolicy Bypass -File blueprint/starter-pack/init-blueprint.ps1 -TargetDir "<repo>" -ProjectName "<name>"`
