# Security Policy

## Reporting a vulnerability

Please do not open a public issue for security problems.

Report privately through GitHub: **Security tab > Report a vulnerability** on this
repository (private vulnerability reporting). Include what you found, how to
reproduce it, and the impact you expect.

You will get an acknowledgement within 7 days. Confirmed issues are fixed in
priority order, and you are credited in the release notes unless you prefer not to be.

## Scope

- Android app (`androidApp`, `composeApp`)
- Web app and telemetry hub (`web`)
- Go worker and PostgREST edge (`core-go`, `oracle`)

Out of scope: third-party services (Google, YouTube, ESPN, RevenueCat) and
findings that need a rooted device or physical access.

## How secrets are protected here

- Secret scanning with Gitleaks on every push and weekly, plus a local pre-commit hook (`lefthook.yml`).
- Dependency, container and code scanning (Trivy, govulncheck, CodeQL) on every push.
- All GitHub Actions are pinned to full commit SHAs and audited with zizmor.
- Details and automation steps: `docs/SECURITY_AUTOMATION.md`.
