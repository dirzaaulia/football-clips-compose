#!/usr/bin/env bash
# Sends a short ops message to Discord. Uses DISCORD_OPS_WEBHOOK_URL when set, otherwise the
# existing FootballClips bot (DISCORD_BOT_TOKEN + DISCORD_CHANNEL_ID) so no extra setup is needed.
# Usage: fc_notify.sh "message"   (never fails the caller)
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
PAYLOAD="$(printf '{"content":"%s"}' "$(printf '%s' "${MSG}" | sed 's/\\/\\\\/g; s/"/\\"/g' | cut -c1-1800)")"

WEBHOOK="$(read_var DISCORD_OPS_WEBHOOK_URL)"
if [ -n "${WEBHOOK}" ]; then
    curl -fsS -m 15 -H "Content-Type: application/json" -d "${PAYLOAD}" "${WEBHOOK}" >/dev/null 2>&1 || true
    exit 0
fi

TOKEN="$(read_var DISCORD_BOT_TOKEN)"
CHANNEL="$(read_var DISCORD_CHANNEL_ID)"
if [ -n "${TOKEN}" ] && [ -n "${CHANNEL}" ]; then
    curl -fsS -m 15 -H "Authorization: Bot ${TOKEN}" -H "Content-Type: application/json" \
        -d "${PAYLOAD}" "https://discord.com/api/v10/channels/${CHANNEL}/messages" >/dev/null 2>&1 || true
fi
exit 0
