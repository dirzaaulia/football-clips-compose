# {{PROJECT_NAME}} Engineering Rules ({{STACK}})

## Non-Negotiable Budgets & Hygiene
- **Maximum File Length**: **250 lines** (ViewModels max **150 lines**, Go `cmd/*/main.go` max **100 lines**, functions/composables max **40 lines**).
- **Zero Wildcard Imports**: Explicit imports only.
- **Zero Raw Emojis / Spinners in Production UI**: Vector icons and 1:1 shimmer skeletons only.
- **Zero Hardcoded Secrets or IPs**: Read credentials from environment variables or secret stores.

## L0–L4 Automated Testing Pyramid
- **L0**: `eng-gate check`, linters (`golangci-lint`, `eslint --max-warnings=0`, `detekt`/`spotless`), strict typechecking.
- **L1**: Frozen JSON Schema contracts under `openspec/specs/contracts/`.
- **L2**: Backend unit, replay, and ephemeral PostgreSQL integration tests.
- **L3**: Client unit, Flow/state, DI graph, and accessibility semantics tests.
- **L4**: E2E smoke + axe accessibility + bundle/performance budgets.

## Agent Synchronization & ARIA Entry Point
- Root `ARIA.md` (`<= 2200` chars) provides the compact `$0` boot context for ARIA bots; `policy.yaml` + `.agents/blueprint.json` define enforced machine rules.
- Authoritative rules live in `AGENTS.md`. Mirror updates to `CLAUDE.md`, `.cursorrules`, and `.github/copilot-instructions.md`.
