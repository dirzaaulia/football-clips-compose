# Security Automation

Everything here is free ($0) and runs without stored passwords or key files.

## What runs automatically

| Check | Where | When |
| :--- | :--- | :--- |
| Secret scan (Gitleaks, config `.gitleaks.toml`) | `security.yml` | push to main, pull requests, weekly |
| Same scan before a commit | `lefthook.yml` (`gitleaks protect --staged`) | every local commit |
| Dependency, filesystem and code scan (Trivy, govulncheck, CodeQL) | `security.yml` | same as above |
| Workflow audit (zizmor) | `security.yml` | same as above |
| Firebase key lock check | `infra-drift.yml` | weekly |

## Gitleaks history allowlist

`.gitleaks.toml` lists 12 reviewed commits that contain old, already-dead keys (decommissioned
Supabase project, old Firebase keys, a deleted worker token). New leaks still fail the scan.
Never add a commit to that list without confirming the key is revoked.

## Firebase Android key lock (one-time setup, about 5 minutes)

The Firebase key is public by design, but locking it to the app means nobody else can use it.

1. Open Google Cloud Shell (free) for the `highlightdata` project.
2. Get the SHA-1 fingerprints of your upload key and the Play app-signing key
   (Play Console > App integrity).
3. Run:

   ```bash
   SHA1_LIST='AA:BB:...,CC:DD:...' bash scripts/security/bootstrap-gcp.sh
   ```

4. Copy the three values it prints into GitHub > Settings > Secrets and variables > Actions > Variables
   (`GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `ANDROID_SHA1_FINGERPRINTS`).

The script creates a robot account that can only manage API keys, and lets only this GitHub
repository use it. After that `infra-drift.yml` checks every week that the lock is still in place.
If someone changes the key by hand, the check fails; re-lock it by running the workflow manually with
`apply` ticked (only after it is on `main`).

The infrastructure code lives in `infra/gcp/` (OpenTofu). The optional list of allowed Google APIs
(`firebase_api_services`) is empty on purpose; fill it only after confirming which APIs the app calls.

## Manual follow-ups (cannot be automated from the repo)

- Done on 2026-12-15: `FC_INTERNAL_TOKEN` and legacy `SUPABASE_*` removed from the server env, Dependabot
  alerts and security updates, secret scanning with push protection, and branch protection for `main`
  (required checks, no force push, admins may bypass) are on.
- Done on 2026-12-16: the Android Firebase key is locked to `com.dirzaaulia.footballclips` with three SHA-1 fingerprints (upload, Play App Signing, debug) and still keeps its 27 API targets. The service account, workload identity pool and state bucket exist and the three GitHub variables are set. Google's usage check was skipped on purpose: the only recent traffic was one rejected Gemini call. Roll back with the snapshot of the old key settings or `gcloud services api-keys update <uid> --clear-restrictions`.
- Still manual: keep an eye on the backup bucket quota.

## Re-recording Android screenshot baselines

Change `.github/record-screenshots.trigger` and push; the `record-screenshots.yml` workflow records
the Roborazzi images on a CI runner and commits them back to the branch.
