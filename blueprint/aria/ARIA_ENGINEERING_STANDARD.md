# ARIA Multi-Agent Enterprise Engineering Standard ($0 Tier)

This workspace ships a self-contained, `$0` industry-grade engineering system discoverable via `.agents/blueprint.json` and `blueprint/core/constitution.yaml`.

## 1. Multi-Agent Role Topology for ARIA

1. **Planner / Spec Architect**:
   - Reads `openspec/project.yaml`, `openspec/specs/*/spec.md`, and `openspec/specs/contracts/*.schema.json`.
   - Proposes any cross-pillar or schema change under `openspec/changes/<change-id>/` before editing code.
2. **Implementer (Backend / Web / Mobile)**:
   - Enforces file (`<= 250L`), ViewModel (`<= 150L`), entrypoint (`<= 100L`), and function (`<= 40L`) budgets.
   - Respects `.agents/hooks.json` pre-write guardrails and keeps zero wildcard imports, emojis, or circular spinners.
3. **Security & Contract Auditor**:
   - Verifies least-privilege database roles, server-side OIDC/webhook verification, zero secrets/IPs, and 3-stack deserialization parity against `openspec/specs/contracts/fixtures/`.
4. **QA & Performance Gatekeeper**:
   - Executes L0 (`eng-gate`), L1 (`verify-openspec`), L2 (`go test -race` + PostgreSQL integration), L3 (Vitest + Robolectric/Koin/A11y/Kover), and L4 (bundle budget + Playwright/axe + Lighthouse + Baseline Profile).
5. **Release & Sync Maintainer**:
   - Runs `eng-gate sync-agents` whenever `AGENTS.md` changes so `CLAUDE.md`, `.cursorrules`, and `.github/copilot-instructions.md` never drift.

## 2. Applying to External / Office Repositories

Run either bootstrapper with zero paid dependencies:
- **Linux / macOS**: `bash blueprint/starter-pack/init-blueprint.sh /path/to/office-repo "ProjectName" polyglot`
- **Windows**: `powershell -ExecutionPolicy Bypass -File blueprint/starter-pack/init-blueprint.ps1 -TargetDir "C:\path\to\office-repo" -ProjectName "ProjectName" -Stack "polyglot"`
