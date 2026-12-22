#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${ORACLE_ENV_FILE:-/home/ubuntu/jarvis/.env}"
if [ -f "${ENV_FILE}" ]; then
    set -a
    # shellcheck disable=SC1090
    source "${ENV_FILE}"
    set +a
fi

BACKUP_DIR="${BACKUP_DIR:-/home/ubuntu/jarvis/storage/backups}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
TMP_FILE="${BACKUP_DIR}/.footballclips_${TIMESTAMP}.sql.gz.tmp"
TMP_GLOBALS="${BACKUP_DIR}/.footballclips_globals_${TIMESTAMP}.sql.gz.tmp"
BACKUP_FILE="${BACKUP_DIR}/footballclips_${TIMESTAMP}.sql.gz"
GLOBALS_FILE="${BACKUP_DIR}/footballclips_globals_${TIMESTAMP}.sql.gz"
LATEST_LINK="${BACKUP_DIR}/footballclips_latest.sql.gz"
LATEST_GLOBALS_LINK="${BACKUP_DIR}/footballclips_globals_latest.sql.gz"
OFFSITE_TARGETS=()

notify_discord() {
    "$(dirname "$0")/fc_notify.sh" "[Oracle Backup] $1" || true
}

upload_target_and_sha() {
    local file_path="$1"
    local sha_file="${file_path}.sha256"
    local uploaded_any=0
    (cd "$(dirname "${file_path}")" && sha256sum "$(basename "${file_path}")") > "${sha_file}"
    if [ -f "/home/ubuntu/jarvis/.r2_env" ]; then
        set -a
        # shellcheck disable=SC1091
        source "/home/ubuntu/jarvis/.r2_env"
        set +a
        if command -v aws >/dev/null 2>&1 && [ -n "${R2_BUCKET:-}" ]; then
            aws s3 cp "${file_path}" "s3://${R2_BUCKET}/backups/$(basename "${file_path}")" \
                --endpoint-url "https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
            aws s3 cp "${sha_file}" "s3://${R2_BUCKET}/backups/$(basename "${sha_file}")" \
                --endpoint-url "https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
            OFFSITE_TARGETS+=("R2")
            uploaded_any=1
        elif command -v rclone >/dev/null 2>&1 && [ -n "${R2_RCLONE_REMOTE:-}" ]; then
            rclone copy "${file_path}" "${R2_RCLONE_REMOTE}"
            rclone copy "${sha_file}" "${R2_RCLONE_REMOTE}"
            OFFSITE_TARGETS+=("R2")
            uploaded_any=1
        fi
    fi
    if command -v rclone >/dev/null 2>&1 && [ -n "${B2_DB_KEY_ID:-}" ] && [ -n "${B2_DB_APPLICATION_KEY:-}" ] && [ -n "${B2_DB_BUCKET:-}" ]; then
        export RCLONE_CONFIG_B2DB_TYPE="b2"
        export RCLONE_CONFIG_B2DB_ACCOUNT="${B2_DB_KEY_ID}"
        export RCLONE_CONFIG_B2DB_KEY="${B2_DB_APPLICATION_KEY}"
        rclone copy "${file_path}" "b2db:${B2_DB_BUCKET}/postgres-dumps"
        rclone copy "${sha_file}" "b2db:${B2_DB_BUCKET}/postgres-dumps"
        OFFSITE_TARGETS+=("B2")
        uploaded_any=1
    fi
    if [ "${uploaded_any}" -eq 1 ]; then
        return 0
    fi
    return 1
}

trap 'rm -f "${TMP_FILE}" "${TMP_GLOBALS}"; notify_discord "FAILED at line ${LINENO}"' ERR

LOCK_FILE=/tmp/fc-backup.lock
exec 9>"${LOCK_FILE}"
flock -n 9 || { echo "Another backup is already running" >&2; exit 0; }

mkdir -p "${BACKUP_DIR}"
echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Starting verified PostgreSQL 16 backup..."

docker exec jarvis-postgres pg_dumpall --globals-only -U postgres | gzip -9 -c > "${TMP_GLOBALS}"
gzip -t "${TMP_GLOBALS}"
mv "${TMP_GLOBALS}" "${GLOBALS_FILE}"
(cd "${BACKUP_DIR}" && sha256sum "$(basename "${GLOBALS_FILE}")") > "${GLOBALS_FILE}.sha256"
ln -sf "${GLOBALS_FILE}" "${LATEST_GLOBALS_LINK}"

docker exec jarvis-postgres pg_dump -U postgres -d footballclips --no-owner | gzip -9 -c > "${TMP_FILE}"
gzip -t "${TMP_FILE}"
mv "${TMP_FILE}" "${BACKUP_FILE}"
(cd "${BACKUP_DIR}" && sha256sum "$(basename "${BACKUP_FILE}")") > "${BACKUP_FILE}.sha256"
ln -sf "${BACKUP_FILE}" "${LATEST_LINK}"

UPLOAD_DB="${BACKUP_FILE}"
UPLOAD_GLOBALS="${GLOBALS_FILE}"
if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
    if ! command -v age >/dev/null 2>&1; then
        echo "ERROR: BACKUP_AGE_RECIPIENT is set but age is not installed" >&2
        exit 1
    fi
    age -r "${BACKUP_AGE_RECIPIENT}" -o "${BACKUP_FILE}.age" "${BACKUP_FILE}"
    age -r "${BACKUP_AGE_RECIPIENT}" -o "${GLOBALS_FILE}.age" "${GLOBALS_FILE}"
    UPLOAD_DB="${BACKUP_FILE}.age"
    UPLOAD_GLOBALS="${GLOBALS_FILE}.age"
else
    echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Backup WARN: BACKUP_AGE_RECIPIENT unset; offsite upload is unencrypted" >&2
fi

DB_OFFSITE=0
if upload_target_and_sha "${UPLOAD_DB}"; then
    DB_OFFSITE=1
fi
if ! upload_target_and_sha "${UPLOAD_GLOBALS}"; then
    echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Backup WARN: globals offsite upload failed" >&2
fi

find "${BACKUP_DIR}" -name "footballclips_*.sql.gz*" -type f -mtime +14 -delete
SIZE_MB="$(du -m "${BACKUP_FILE}" | cut -f1)"

UNIQUE_TARGETS=""
if [ "${#OFFSITE_TARGETS[@]}" -gt 0 ]; then
    UNIQUE_TARGETS="$(printf '%s\n' "${OFFSITE_TARGETS[@]}" | sort -u | paste -sd, -)"
fi

if [ "${DB_OFFSITE}" -eq 1 ] && [ -n "${UNIQUE_TARGETS}" ]; then
    echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Backup OK (local + offsite=${UNIQUE_TARGETS}): $(basename "${BACKUP_FILE}") (${SIZE_MB}MB)"
    notify_discord "OK $(basename "${BACKUP_FILE}") (${SIZE_MB}MB + globals, offsite=${UNIQUE_TARGETS})"
else
    echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Backup WARN (LOCAL-ONLY, no offsite uploaded): $(basename "${BACKUP_FILE}") (${SIZE_MB}MB)" >&2
    notify_discord "WARN $(basename "${BACKUP_FILE}") (${SIZE_MB}MB + globals, LOCAL-ONLY: no offsite uploaded)"
    if [ "${REQUIRE_OFFSITE:-false}" = "true" ]; then
        exit 1
    fi
fi
