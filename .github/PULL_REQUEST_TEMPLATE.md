## Summary

Describe the change and link the relevant `openspec/changes/<id>/` proposal (if any).

## 4-Gate Verification Checklist

- [ ] **L0 Policy Gate**: `cd core-go && go run ./cmd/eng-gate check --root ..` passes with 0 violations (`<= 250L`/file, `<= 150L`/ViewModel, `<= 100L`/Go `cmd/*/main.go`, zero wildcards/emojis/spinners/legacy literals, synced agent mirrors).
- [ ] **L1 OpenSpec & Contracts**: `cd core-go && go run ./cmd/eng-gate verify-openspec --root ..` and cross-stack contract tests pass.
- [ ] **L2 Backend Go**: `cd core-go && go vet ./... && go test -race -count=1 ./... && go build ./...` passes.
- [ ] **L3 Web & Android**:
  - `cd web && npm run lint -- --max-warnings=0 && npx tsc --noEmit --incremental false && npm run test`
  - `./gradlew :composeApp:testAndroidHostTest :androidApp:testDebugUnitTest :composeApp:koverXmlReport checkLineBudget`
- [ ] **L4 Performance & E2E**: `cd web && npm run build && npm run budget` passes.
