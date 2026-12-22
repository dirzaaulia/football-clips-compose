#!/usr/bin/env bash
set -euo pipefail

START_SEC="${SECONDS}"
BACKUP_INPUT="${1:-/home/ubuntu/jarvis/storage/backups/footballclips_latest.sql.gz}"
BACKUP_FILE="$(readlink -f "${BACKUP_INPUT}" 2>/dev/null || echo "${BACKUP_INPUT}")"
BACKUP_DIR="$(dirname "${BACKUP_FILE}")"
GLOBALS_DEFAULT="${BACKUP_DIR}/footballclips_globals_latest.sql.gz"
GLOBALS_FILE="$(readlink -f "${2:-${GLOBALS_DEFAULT}}" 2>/dev/null || echo "${GLOBALS_DEFAULT}")"
CONTAINER_NAME="fc-backup-verify-$$"
# Restore with the same Postgres image the dump was taken from. A newer pg_dump emits
# psql commands (\restrict) that an older, pinned psql rejects.
VERIFY_IMAGE="${VERIFY_IMAGE:-$(docker inspect jarvis-postgres --format '{{.Config.Image}}' 2>/dev/null || echo postgres:16-alpine)}"

notify_discord() {
    "$(dirname "$0")/fc_notify.sh" "[Oracle Restore Verify] $1" || true
}

cleanup() {
    docker rm -f "${CONTAINER_NAME}" >/dev/null 2>&1 || true
}
trap cleanup EXIT
trap 'notify_discord "FAILED at line ${LINENO} for $(basename "${BACKUP_FILE}")"' ERR

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "ERROR: backup file not found: ${BACKUP_FILE}" >&2
    exit 1
fi

gzip -t "${BACKUP_FILE}"
if [ -f "${BACKUP_FILE}.sha256" ]; then
    (cd "${BACKUP_DIR}" && sha256sum -c "$(basename "${BACKUP_FILE}.sha256")")
else
    echo "ERROR: missing checksum file ${BACKUP_FILE}.sha256" >&2
    exit 1
fi

docker run -d --name "${CONTAINER_NAME}" \
    --memory=1g --cpus=1.0 \
    -e POSTGRES_PASSWORD=verify_ephemeral_pw \
    -e POSTGRES_DB=footballclips_verify \
    "${VERIFY_IMAGE}" >/dev/null

READY=0
for _ in $(seq 1 45); do
    if docker exec "${CONTAINER_NAME}" pg_isready -h 127.0.0.1 -p 5432 -U postgres -d footballclips_verify >/dev/null 2>&1; then
        READY=1
        break
    fi
    sleep 1
done
if [ "${READY}" -ne 1 ]; then
    echo "ERROR: ephemeral verify Postgres did not become ready within 45s" >&2
    exit 1
fi

if [ -f "${GLOBALS_FILE}" ]; then
    gzip -t "${GLOBALS_FILE}"
    zcat "${GLOBALS_FILE}" | grep -vE '^(CREATE|ALTER) ROLE postgres\b' | docker exec -i "${CONTAINER_NAME}" psql -U postgres -d postgres >/dev/null || true
else
    docker exec -i "${CONTAINER_NAME}" psql -v ON_ERROR_STOP=1 -U postgres -d footballclips_verify >/dev/null <<'SQL'
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'web_anon') THEN CREATE ROLE web_anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fc_operations') THEN CREATE ROLE fc_operations NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN CREATE ROLE authenticator NOINHERIT LOGIN; END IF;
END $$;
SQL
fi

zcat "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" psql -v ON_ERROR_STOP=1 -U postgres -d footballclips_verify >/dev/null

MATCH_COUNT="$(docker exec "${CONTAINER_NAME}" psql -tAc "SELECT COUNT(*) FROM public.matches" -U postgres -d footballclips_verify)"
VIDEO_COUNT="$(docker exec "${CONTAINER_NAME}" psql -tAc "SELECT COUNT(*) FROM public.match_videos" -U postgres -d footballclips_verify)"
ARTICLE_COUNT="$(docker exec "${CONTAINER_NAME}" psql -tAc "SELECT COUNT(*) FROM public.editorial_articles" -U postgres -d footballclips_verify)"
RLS_COUNT="$(docker exec "${CONTAINER_NAME}" psql -tAc "SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public'" -U postgres -d footballclips_verify)"
ANON_OK="$(docker exec "${CONTAINER_NAME}" psql -tAc "SET ROLE web_anon; SELECT COUNT(*) FROM public.matches;" -U postgres -d footballclips_verify 2>/dev/null | tail -n 1)"; ANON_OK="${ANON_OK:--1}"
ELAPSED="$((SECONDS - START_SEC))"
SUMMARY="(${ELAPSED}s): matches=${MATCH_COUNT}, match_videos=${VIDEO_COUNT}, editorial_articles=${ARTICLE_COUNT}, rls=${RLS_COUNT}, web_anon_matches=${ANON_OK}"
if [ "${MATCH_COUNT}" -lt 1 ] || [ "${RLS_COUNT}" -lt 1 ] || [ "${ANON_OK}" -lt 0 ]; then
    echo "ERROR: restored database failed verification ${SUMMARY}" >&2
    notify_discord "FAILED ${SUMMARY}"
    exit 1
fi
echo "Verified restore OK ${SUMMARY}"
notify_discord "OK ${SUMMARY}"
