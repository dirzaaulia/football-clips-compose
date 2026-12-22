#!/usr/bin/env bash
# Every 5 minutes: checks daemon health, restart loops, panics, YouTube quota, and backup freshness.
set -uo pipefail

STATE_DIR=/opt/fc/state
mkdir -p "${STATE_DIR}" 2>/dev/null || STATE_DIR=/tmp
STATE="${STATE_DIR}/healthcheck.state"
RESTART_FILE="${STATE_DIR}/nrestarts.last"
NOTIFY="$(dirname "$0")/fc_notify.sh"

PROBLEMS=()

READYZ="$(curl -s -m 8 http://127.0.0.1:8094/readyz || true)"
if ! systemctl is-active --quiet fc-daemon; then
    PROBLEMS+=("fc-daemon service is not running")
elif ! printf '%s' "${READYZ}" | grep -q '"status":"ready"'; then
    PROBLEMS+=("fc-daemon /readyz is not ready: ${READYZ:0:180}")
fi

NRESTARTS="$(systemctl show fc-daemon.service -p NRestarts --value 2>/dev/null || echo 0)"
LAST_NRESTARTS="$(cat "${RESTART_FILE}" 2>/dev/null || echo "${NRESTARTS}")"
if [ "${NRESTARTS}" -gt "${LAST_NRESTARTS}" ] 2>/dev/null; then
    PROBLEMS+=("fc-daemon restarted $((NRESTARTS - LAST_NRESTARTS)) time(s) (NRestarts=${NRESTARTS})")
fi
printf '%s' "${NRESTARTS}" > "${RESTART_FILE}"

RECENT_PANICS="$(journalctl -u fc-daemon --since "-10 min" --no-pager 2>/dev/null | grep -cE "panic:|DAEMON_PANIC_RECOVERED" || true)"
if [ "${RECENT_PANICS}" -gt 0 ] 2>/dev/null; then
    PROBLEMS+=("fc-daemon logged ${RECENT_PANICS} panic event(s) in the last 10m")
fi

QUOTA_USED="$(curl -s -m 5 http://127.0.0.1:8094/metrics 2>/dev/null | awk '/^fc_youtube_quota_used /{print int($2); exit}' || true)"
if [ -n "${QUOTA_USED}" ]; then
    if [ "${QUOTA_USED}" -ge 57000 ]; then
        PROBLEMS+=("YouTube quota critical: ${QUOTA_USED}/60000 (>=95%)")
    elif [ "${QUOTA_USED}" -ge 48000 ]; then
        PROBLEMS+=("YouTube quota high: ${QUOTA_USED}/60000 (>=80%)")
    fi
fi

LATEST_BACKUP="$(ls -1t /home/ubuntu/jarvis/storage/backups/footballclips_*.sql.gz* 2>/dev/null | head -n1 || true)"
if [ -n "${LATEST_BACKUP}" ]; then
    AGE_HOURS="$(( ( $(date +%s) - $(stat -c %Y "${LATEST_BACKUP}") ) / 3600 ))"
    if [ "${AGE_HOURS}" -gt 26 ]; then
        PROBLEMS+=("Latest postgres backup is ${AGE_HOURS}h old (>26h)")
    fi
fi

PROBLEM_KEY="$(printf '%s|' "${PROBLEMS[@]:-}")"
LAST="$(cat "${STATE}" 2>/dev/null || true)"
if [ "${#PROBLEMS[@]}" -gt 0 ] && [ "${LAST}" != "${PROBLEM_KEY}" ]; then
    BODY="$(printf '%s\n' "${PROBLEMS[@]}")"
    "${NOTIFY}" "[ALERT] FootballClips ops check:"$'\n'"${BODY}" || true
    printf '%s' "${PROBLEM_KEY}" > "${STATE}"
elif [ "${#PROBLEMS[@]}" -eq 0 ] && [ -n "${LAST}" ]; then
    "${NOTIFY}" "[RECOVERED] FootballClips healthcheck is green again" || true
    : > "${STATE}"
fi
exit 0
