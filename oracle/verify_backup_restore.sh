#!/usr/bin/env bash
set -euo pipefail

BACKUP_INPUT="${1:-/home/ubuntu/jarvis/storage/backups/footballclips_latest.sql.gz}"
BACKUP_FILE="$(readlink -f "${BACKUP_INPUT}" 2>/dev/null || echo "${BACKUP_INPUT}")"
CONTAINER_NAME="fc-backup-verify-$$"

cleanup() {
    docker rm -f "${CONTAINER_NAME}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "ERROR: backup file not found: ${BACKUP_FILE}" >&2
    exit 1
fi

gzip -t "${BACKUP_FILE}"
if [ -f "${BACKUP_FILE}.sha256" ]; then
    sha256sum -c "${BACKUP_FILE}.sha256"
else
    echo "ERROR: missing checksum file ${BACKUP_FILE}.sha256" >&2
    exit 1
fi

docker run -d --name "${CONTAINER_NAME}" \
    -e POSTGRES_PASSWORD=verify_ephemeral_pw \
    -e POSTGRES_DB=footballclips_verify \
    postgres:16.8-alpine >/dev/null

for _ in $(seq 1 30); do
    if docker exec "${CONTAINER_NAME}" pg_isready -U postgres -d footballclips_verify >/dev/null 2>&1; then
        break
    fi
    sleep 1
done

zcat "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" psql -v ON_ERROR_STOP=1 -U postgres -d footballclips_verify >/dev/null

MATCH_COUNT="$(docker exec "${CONTAINER_NAME}" psql -tAc "SELECT COUNT(*) FROM public.matches" -U postgres -d footballclips_verify)"
RLS_COUNT="$(docker exec "${CONTAINER_NAME}" psql -tAc "SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public'" -U postgres -d footballclips_verify)"
echo "Verified restore OK: matches=${MATCH_COUNT}, rls_policies=${RLS_COUNT}"

if [ "${MATCH_COUNT}" -lt 1 ] || [ "${RLS_COUNT}" -lt 1 ]; then
    echo "ERROR: restored database failed match/RLS verification" >&2
    exit 1
fi
