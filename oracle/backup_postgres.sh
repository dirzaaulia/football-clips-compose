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
BACKUP_FILE="${BACKUP_DIR}/footballclips_${TIMESTAMP}.sql.gz"
GLOBALS_FILE="${BACKUP_DIR}/footballclips_globals_${TIMESTAMP}.sql.gz"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
LATEST_LINK="${BACKUP_DIR}/footballclips_latest.sql.gz"

notify_discord() {
    local status_msg="$1"
    if [ -n "${DISCORD_OPS_WEBHOOK_URL:-}" ]; then
        curl -fsS -H "Content-Type: application/json" \
            -d "{\"content\":\"[Oracle Backup] ${status_msg}\"}" \
            "${DISCORD_OPS_WEBHOOK_URL}" >/dev/null || true
    fi
}

trap 'rm -f "${TMP_FILE}"; notify_discord "FAILED at line ${LINENO}"' ERR

mkdir -p "${BACKUP_DIR}"
echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Starting verified PostgreSQL 16 backup..."

docker exec jarvis-postgres pg_dumpall --globals-only -U postgres \
    | gzip -9 -c > "${GLOBALS_FILE}"

docker exec jarvis-postgres pg_dump -U postgres -d footballclips --no-owner --no-privileges \
    | gzip -9 -c > "${TMP_FILE}"

gzip -t "${TMP_FILE}"
mv "${TMP_FILE}" "${BACKUP_FILE}"
sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
ln -sf "${BACKUP_FILE}" "${LATEST_LINK}"

UPLOAD_TARGET="${BACKUP_FILE}"
if [ -n "${BACKUP_AGE_RECIPIENT:-}" ] && command -v age >/dev/null 2>&1; then
    age -r "${BACKUP_AGE_RECIPIENT}" -o "${BACKUP_FILE}.age" "${BACKUP_FILE}"
    UPLOAD_TARGET="${BACKUP_FILE}.age"
fi

if [ -f "/home/ubuntu/jarvis/.r2_env" ]; then
    set -a
    # shellcheck disable=SC1091
    source "/home/ubuntu/jarvis/.r2_env"
    set +a
    if command -v aws >/dev/null 2>&1 && [ -n "${R2_BUCKET:-}" ]; then
        aws s3 cp "${UPLOAD_TARGET}" "s3://${R2_BUCKET}/backups/$(basename "${UPLOAD_TARGET}")" \
            --endpoint-url "https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
        aws s3 cp "${CHECKSUM_FILE}" "s3://${R2_BUCKET}/backups/$(basename "${CHECKSUM_FILE}")" \
            --endpoint-url "https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
    elif command -v rclone >/dev/null 2>&1 && [ -n "${R2_RCLONE_REMOTE:-}" ]; then
        rclone copy "${UPLOAD_TARGET}" "${R2_RCLONE_REMOTE}"
        rclone copy "${CHECKSUM_FILE}" "${R2_RCLONE_REMOTE}"
    fi
fi

if command -v rclone >/dev/null 2>&1 && [ -n "${B2_DB_KEY_ID:-}" ] && [ -n "${B2_DB_APPLICATION_KEY:-}" ] && [ -n "${B2_DB_BUCKET:-}" ]; then
    export RCLONE_CONFIG_B2DB_TYPE="b2"
    export RCLONE_CONFIG_B2DB_ACCOUNT="${B2_DB_KEY_ID}"
    export RCLONE_CONFIG_B2DB_KEY="${B2_DB_APPLICATION_KEY}"
    rclone copy "${UPLOAD_TARGET}" "b2db:${B2_DB_BUCKET}/postgres-dumps"
    rclone copy "${CHECKSUM_FILE}" "b2db:${B2_DB_BUCKET}/postgres-dumps"
fi

find "${BACKUP_DIR}" -name "footballclips_*.sql.gz*" -type f -mtime +14 -delete
SIZE_MB="$(du -m "${BACKUP_FILE}" | cut -f1)"
echo "[$(date -u +'%Y-%m-%d %H:%M:%SZ')] Backup verified and persisted: $(basename "${BACKUP_FILE}") (${SIZE_MB}MB)"
notify_discord "OK $(basename "${BACKUP_FILE}") (${SIZE_MB}MB + globals)"
