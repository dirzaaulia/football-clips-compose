#!/usr/bin/env bash
# One-time setup, run by the project owner in Google Cloud Shell (free). It prepares everything
# so that GitHub can manage the Firebase API key restriction with NO stored password or key file:
#   1. turns on the needed Google APIs
#   2. creates a small robot account that may only manage API keys
#   3. lets ONLY this GitHub repository act as that robot account (Workload Identity Federation)
#   4. creates a free state bucket for the infrastructure code
#   5. locks the existing Android Firebase key to the app (package + SHA-1) right away
# Safe to run again: every step checks whether it already exists.
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-highlightdata}"
GITHUB_REPO="${GITHUB_REPO:-dirzaaulia/football-clips-compose}"
PACKAGE_NAME="${PACKAGE_NAME:-com.dirzaaulia.footballclips}"
SA_NAME="fc-infra-keys"
POOL="github-pool"
PROVIDER="github-provider"
BUCKET="${PROJECT_ID}-fc-tfstate"
# Comma separated SHA-1 fingerprints (upload key + Play app signing key), e.g. "AA:BB:...,CC:DD:..."
SHA1_LIST="${SHA1_LIST:-}"

if [[ -z "${SHA1_LIST}" ]]; then
  echo "Set SHA1_LIST first, e.g.: SHA1_LIST='AA:BB:..,CC:DD:..' bash $0" >&2
  exit 1
fi

gcloud config set project "${PROJECT_ID}" >/dev/null
PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

echo "[1/5] Enabling APIs"
gcloud services enable apikeys.googleapis.com iam.googleapis.com iamcredentials.googleapis.com \
  sts.googleapis.com cloudresourcemanager.googleapis.com storage.googleapis.com

echo "[2/5] Robot account (only manages API keys)"
gcloud iam service-accounts describe "${SA_EMAIL}" >/dev/null 2>&1 ||
  gcloud iam service-accounts create "${SA_NAME}" --display-name="Football Clips API key automation"
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" --role="roles/serviceusage.apiKeysAdmin" --condition=None >/dev/null

echo "[3/5] GitHub login without secrets (Workload Identity Federation)"
gcloud iam workload-identity-pools describe "${POOL}" --location=global >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools create "${POOL}" --location=global --display-name="GitHub"
gcloud iam workload-identity-pools providers describe "${PROVIDER}" --location=global \
  --workload-identity-pool="${POOL}" >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools providers create-oidc "${PROVIDER}" --location=global \
    --workload-identity-pool="${POOL}" --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
    --attribute-condition="assertion.repository=='${GITHUB_REPO}'"
gcloud iam service-accounts add-iam-policy-binding "${SA_EMAIL}" \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/attribute.repository/${GITHUB_REPO}" >/dev/null

echo "[4/5] State bucket (free tier region)"
gcloud storage buckets describe "gs://${BUCKET}" >/dev/null 2>&1 ||
  gcloud storage buckets create "gs://${BUCKET}" --location=us-central1 --uniform-bucket-level-access
gcloud storage buckets add-iam-policy-binding "gs://${BUCKET}" \
  --member="serviceAccount:${SA_EMAIL}" --role="roles/storage.objectAdmin" >/dev/null

echo "[5/5] Restricting the Android Firebase key to ${PACKAGE_NAME}"
KEY_NAME="$(gcloud services api-keys list --filter='displayName~"Android key"' --format='value(name)' | head -n1)"
if [[ -z "${KEY_NAME}" ]]; then
  echo "No key named 'Android key ...' found. List keys with: gcloud services api-keys list" >&2
  exit 1
fi
ARGS=()
IFS=',' read -ra FPS <<<"${SHA1_LIST}"
for fp in "${FPS[@]}"; do ARGS+=("--allowed-application=sha1_fingerprint=${fp},package_name=${PACKAGE_NAME}"); done
gcloud services api-keys update "${KEY_NAME}" "${ARGS[@]}"

cat <<DONE

Done. Add these two values in GitHub > Settings > Secrets and variables > Actions > Variables:
  GCP_WORKLOAD_IDENTITY_PROVIDER = projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}
  GCP_SERVICE_ACCOUNT            = ${SA_EMAIL}
  ANDROID_SHA1_FINGERPRINTS      = ${SHA1_LIST}
Nothing secret is stored anywhere.
DONE
