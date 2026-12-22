#!/usr/bin/env bash
# Sends a short ops message to Discord with proper JSON escaping and failure logging.
# Uses DISCORD_OPS_WEBHOOK_URL when set, otherwise falls back to DISCORD_ALERT_WEBHOOK_URL or
# DISCORD_BOT_TOKEN + DISCORD_CHANNEL_ID.
set -uo pipefail

read_var() {
    local key="$1" f val
    if [ -n "${!key:-}" ]; then printf '%s' "${!key}"; return; fi
    for f in /opt/fc/.env /home/ubuntu/jarvis/.env; do
        [ -r "$f" ] || continue
        val="$(grep -m1 "^${key}=" "$f" 2>/dev/null | cut -d= -f2- | tr -d "\"'\r")"
        if [ -n "${val}" ]; then printf '%s' "${val}"; return; fi
    done
}

MSG="${1:-}"
[ -n "${MSG}" ] || exit 0
PAYLOAD="$(MSG_INPUT="${MSG}" python3 -c 'import json, os; print(json.dumps({"content": os.environ["MSG_INPUT"][:1900]}))')" || {
    logger -t fc-notify "failed to encode JSON payload"
    exit 1
}

send_http() {
    local url="$1"; shift
    local code
    code="$(curl -sS -o /tmp/fc_notify_resp.$$ -w '%{http_code}' -m 15 "$@" -H "Content-Type: application/json" -d "${PAYLOAD}" "${url}" 2>/tmp/fc_notify_err.$$ || echo "000")"
    if [ "${code}" -lt 200 ] || [ "${code}" -ge 300 ]; then
        local detail
        detail="$(head -c 200 /tmp/fc_notify_resp.$$ /tmp/fc_notify_err.$$ 2>/dev/null | tr '\n' ' ')"
        logger -t fc-notify "Discord send failed HTTP ${code}: ${detail}"
        echo "fc_notify: Discord send failed HTTP ${code}: ${detail}" >&2
        rm -f /tmp/fc_notify_resp.$$ /tmp/fc_notify_err.$$
        return 1
    fi
    rm -f /tmp/fc_notify_resp.$$ /tmp/fc_notify_err.$$
    return 0
}

WEBHOOK="$(read_var DISCORD_OPS_WEBHOOK_URL)"
[ -n "${WEBHOOK}" ] || WEBHOOK="$(read_var DISCORD_ALERT_WEBHOOK_URL)"
if [ -n "${WEBHOOK}" ]; then
    send_http "${WEBHOOK}"
    exit $?
fi

TOKEN="$(read_var DISCORD_BOT_TOKEN)"
CHANNEL="$(read_var DISCORD_CHANNEL_ID)"
if [ -n "${TOKEN}" ] && [ -n "${CHANNEL}" ]; then
    send_http "https://discord.com/api/v10/channels/${CHANNEL}/messages" -H "Authorization: Bot ${TOKEN}"
    exit $?
fi
logger -t fc-notify "no Discord webhook or bot credentials configured"
exit 1
