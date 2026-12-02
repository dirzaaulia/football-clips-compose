# ARIA Multi-Agent Enterprise Standard ($0 Cost-Tier)

Compact entry point for `D:\Projects\ARIA` multi-agent bots operating on **{{PROJECT_NAME}}** (`{{STACK}}`).

## 1. Non-Negotiable Invariants ($0 Tier)
- **$0 Infrastructure**: Use zero-cost tooling, self-hosted/free-tier automation, and zero paid SaaS dependencies.
- **Hard Code Budgets**: Max `250` lines/file (`300` hard ceiling), `150` lines/ViewModel, `100` lines/Go `cmd/*/main.go`, `40` lines/function. Zero wildcard imports, raw emojis, circular loading spinners, hardcoded secrets/IPs, or untyped domain bags.
- **Contract-First Integrity**: API shapes live in `openspec/specs/contracts/*.schema.json` with matching golden fixtures verified before code merges.

## 2. Canonical Manifests
- Policy rules: `policy.yaml`
- Full agent rules: `AGENTS.md` (mirrored to `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`)
- Blueprint index: `.agents/blueprint.json` | Hooks: `.agents/hooks.json`
- OpenSpec metadata & specs: `openspec/project.yaml` and `openspec/specs/`

## 3. ARIA 5-Role Topology
1. **Spec Architect**: Updates `openspec/` specs & JSON Schema contracts before code edits.
2. **Implementer**: Delivers modular, clean-layered code under `.agents/hooks.json` budgets.
3. **Security Auditor**: Audits auth, least-privilege roles, secret hygiene, and schema parity.
4. **QA Gatekeeper**: Executes L0-L4 verification gates before handoff.
5. **Release Maintainer**: Keeps `AGENTS.md` mirrors synced (`eng-gate sync-agents` or `cmp -s`).

## 4. Local L0-L4 Verification Flow
- **L0 Policy**: Validate file budgets (`<= 250L`), zero forbidden literals/spinners, and `AGENTS.md` mirror parity.
- **L1 Contracts**: Validate OpenSpec JSON Schemas and golden fixtures cleanly.
- **L2 Backend**: Run static analysis (`vet`/lint) plus race-enabled unit and integration suites.
- **L3 Client**: Run strict lint, typecheck, unit tests, accessibility semantics, and coverage reports.
- **L4 E2E**: Run browser/device smoke, bundle budgets, and synthetic endpoint health checks.
