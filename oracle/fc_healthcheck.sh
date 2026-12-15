#!/usr/bin/env bash
# Every 5 minutes: checks the daemon and alerts Discord once per problem (and once on recovery).
set -uo pipefail

STATE=/var/tmp/fc-healthcheck.state
NOTIFY="$(dirname "$0")/fc_notify.sh"
READYZ="$(curl -s -m 8 http://127.0.0.1:8094/readyz || true)"

PROBLEM=""
if ! systemctl is-active --quiet fc-daemon; then
    PROBLEM="fc-daemon service is not running"
elif ! printf '%s' "${READYZ}" | grep -q '"status":"ready"'; then
    PROBLEM="fc-daemon /readyz is not ready: ${READYZ:0:200}"
fi

LAST="$(cat "${STATE}" 2>/dev/null || true)"
if [ -n "${PROBLEM}" ] && [ "${LAST}" != "${PROBLEM}" ]; then
    "${NOTIFY}" "[ALERT] ${PROBLEM}"
    printf '%s' "${PROBLEM}" > "${STATE}"
elif [ -z "${PROBLEM}" ] && [ -n "${LAST}" ]; then
    "${NOTIFY}" "[RECOVERED] fc-daemon is ready again"
    : > "${STATE}"
fi
exit 0
