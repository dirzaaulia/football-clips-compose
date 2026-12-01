---
name: aria-enterprise-blueprint
description: Auto-discoverable $0 industry-grade engineering standard, L0-L4 verification runner, OpenSpec contract validator, and starter-pack bootstrapper for ARIA multi-agent workflows.
---

# ARIA Enterprise Engineering Skill

## When to Activate
- Whenever ARIA opens a repository containing `.agents/blueprint.json` or `policy.yaml`.
- Whenever bootstrapping a new office project using `blueprint/starter-pack/`.

## Standard Operating Workflow
1. **Discover Workspace Policy**:
   - Read `.agents/blueprint.json`, `policy.yaml`, and `openspec/project.yaml`.
2. **Plan via OpenSpec**:
   - Propose architectural or contract changes under `openspec/changes/<change-id>/`.
   - Freeze shared DTO shapes in `openspec/specs/contracts/*.schema.json` with golden JSON fixtures in `openspec/specs/contracts/fixtures/`.
3. **Verify L0–L4 Gates Before Completion**:
   - L0 Policy: `cd core-go && go run ./cmd/eng-gate check --root ..`
   - L0 Sync: `cd core-go && go run ./cmd/eng-gate sync-agents --check --root ..`
   - L1 OpenSpec: `cd core-go && go run ./cmd/eng-gate verify-openspec --root ..`
   - L2 Backend: `cd core-go && go vet ./... && go test -race -count=1 ./... && go build ./...`
   - L3 Web: `cd web && npm run lint -- --max-warnings=0 && npx tsc --noEmit --incremental false && npm run test`
   - L3 Android: `./gradlew :composeApp:testAndroidHostTest :androidApp:testDebugUnitTest :composeApp:koverXmlReport checkLineBudget`
   - L4 Web Budget: `cd web && npm run build && npm run budget`
4. **Bootstrap a New Office Project**:
   - Invoke `blueprint/starter-pack/init-blueprint.sh` or `init-blueprint.ps1` and verify `eng-gate check --root <target>` exits 0.
