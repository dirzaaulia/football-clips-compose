#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${ORACLE_ENV_FILE:-/home/ubuntu/jarvis/.env}"
BASE_DEST="/home/ubuntu/jarvis/storage/cloud/Backblaze"
BACKUP_DIR="/home/ubuntu/jarvis/storage/backups"
LOG_DIR="/home/ubuntu/jarvis/storage/cloud/Backups"

if [ -f "${ENV_FILE}" ]; then
    set -a
    # shellcheck disable=SC1090
    source "${ENV_FILE}"
    set +a
fi

mkdir -p "${BASE_DEST}/personal-web" "${BASE_DEST}/pc-backup" "${LOG_DIR}"

PW_ID="${B2_PW_KEY_ID:-${B2_APPLICATION_KEY_ID:-}}"
PW_KEY="${B2_PW_APPLICATION_KEY:-${B2_APPLICATION_KEY:-}}"
PW_BUCKET="${B2_PW_BUCKET:-${B2_BUCKET_NAME:-}}"

if [ -n "${PW_ID}" ] && [ -n "${PW_KEY}" ] && [ -n "${PW_BUCKET}" ]; then
    export RCLONE_CONFIG_B2PW_TYPE="b2"
    export RCLONE_CONFIG_B2PW_ACCOUNT="${PW_ID}"
    export RCLONE_CONFIG_B2PW_KEY="${PW_KEY}"
    rclone sync "b2pw:${PW_BUCKET}" "${BASE_DEST}/personal-web" \
        --fast-list --transfers 4 --checkers 8 \
        --log-file="${LOG_DIR}/b2_sync_personal_web.log" --log-level INFO --stats 1m
fi

PC_ID="${B2_PC_KEY_ID:-}"
PC_KEY="${B2_PC_APPLICATION_KEY:-}"
PC_BUCKET="${B2_PC_BUCKET:-}"

if [ -n "${PC_ID}" ] && [ -n "${PC_KEY}" ] && [ -n "${PC_BUCKET}" ]; then
    export RCLONE_CONFIG_B2PC_TYPE="b2"
    export RCLONE_CONFIG_B2PC_ACCOUNT="${PC_ID}"
    export RCLONE_CONFIG_B2PC_KEY="${PC_KEY}"
    rclone sync "b2pc:${PC_BUCKET}" "${BASE_DEST}/pc-backup" \
        --fast-list --transfers 4 --checkers 8 \
        --log-file="${LOG_DIR}/b2_sync_pc_backup.log" --log-level INFO --stats 1m
fi

# Offsite PostgreSQL backup replication to B2 archive bucket
DB_B2_ID="${B2_DB_KEY_ID:-${B2_APPLICATION_KEY_ID:-}}"
DB_B2_KEY="${B2_DB_APPLICATION_KEY:-${B2_APPLICATION_KEY:-}}"
DB_B2_BUCKET="${B2_DB_BUCKET:-}"
if [ -n "${DB_B2_ID}" ] && [ -n "${DB_B2_KEY}" ] && [ -n "${DB_B2_BUCKET}" ] && [ -d "${BACKUP_DIR}" ]; then
    export RCLONE_CONFIG_B2DB_TYPE="b2"
    export RCLONE_CONFIG_B2DB_ACCOUNT="${DB_B2_ID}"
    export RCLONE_CONFIG_B2DB_KEY="${DB_B2_KEY}"
    DUMP_INCLUDE="footballclips_*.sql.gz*"
    if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
        DUMP_INCLUDE="footballclips_*.age*"
    fi
    rclone copy "${BACKUP_DIR}" "b2db:${DB_B2_BUCKET}/postgres-dumps" \
        --include "${DUMP_INCLUDE}" \
        --log-file="${LOG_DIR}/b2_sync_postgres_dumps.log" --log-level INFO
fi
