#!/usr/bin/env bash
# One-command deploy of the Go daemon to the Oracle VM from your own computer.
# Needs: go, ssh alias "oracle" (~/.ssh/config), goose on the VM (/usr/local/bin/goose).
# Usage: bash oracle/deploy-local.sh        (from the repo root)
# Builds linux/arm64, uploads, runs migrations as postgres, flips /opt/fc/current, checks /readyz
# and rolls back to the previous release when the new daemon does not become ready.
set -euo pipefail

HOST="${ORACLE_SSH_ALIAS:-oracle}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SHA="$(git -C "${ROOT}" rev-parse --short=12 HEAD)"
OUT="$(mktemp -d)"
trap 'rm -rf "${OUT}"' EXIT

echo "[1/4] Testing and building ${SHA}"
if [ "${ALLOW_DIRTY_DEPLOY:-0}" != "1" ]; then
    if ! git -C "${ROOT}" diff --quiet || ! git -C "${ROOT}" diff --cached --quiet; then
        echo "ERROR: refusing to deploy dirty working tree; commit changes first (or set ALLOW_DIRTY_DEPLOY=1)" >&2
        exit 1
    fi
fi
(cd "${ROOT}/core-go" && go vet ./... && go test -race -count=1 ./... >/dev/null)
(cd "${ROOT}/core-go" && GOOS=linux GOARCH=arm64 CGO_ENABLED=0 go build -trimpath \
    -ldflags="-s -w -X main.version=${SHA} -X main.commit=${SHA} -X main.buildDate=$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    -o "${OUT}/fc-daemon" ./cmd/fc-daemon)
(cd "${OUT}" && sha256sum fc-daemon > fc-daemon.sha256)

echo "[2/4] Uploading"
scp -q "${OUT}/fc-daemon" "${OUT}/fc-daemon.sha256" "${HOST}:/tmp/"
(cd "${ROOT}/oracle" && tar -cf - migrations *.sh systemd) | ssh "${HOST}" 'rm -rf /tmp/fc-oracle && mkdir /tmp/fc-oracle && tar -C /tmp/fc-oracle -xf -'

echo "[3/4] Installing on the VM"
ssh "${HOST}" bash -s -- "${SHA}" <<'REMOTE'
set -euo pipefail
SHA="$1"; REL="/opt/fc/releases/${SHA}"
(cd /tmp && sha256sum -c fc-daemon.sha256 >/dev/null)
sudo install -d -o ubuntu -g ubuntu /opt/fc /opt/fc/releases /opt/fc/oracle "${REL}"
install -m 755 /tmp/fc-daemon "${REL}/fc-daemon"
rsync -a --delete /tmp/fc-oracle/migrations/ /opt/fc/oracle/migrations/
for f in /tmp/fc-oracle/*.sh; do tr -d '\r' < "$f" > "/opt/fc/oracle/$(basename "$f")"; chmod 755 "/opt/fc/oracle/$(basename "$f")"; done
for f in /tmp/fc-oracle/systemd/*; do tr -d '\r' < "$f" | sudo tee "/etc/systemd/system/$(basename "$f")" >/dev/null; done
sudo systemctl daemon-reload
sudo systemctl enable --now fc-healthcheck.timer fc-backup.timer >/dev/null 2>&1 || true
PGPASSWORD="$(grep -m1 '^POSTGRES_PASSWORD=' /home/ubuntu/jarvis/.env | cut -d= -f2-)"
export PGPASSWORD
goose -dir /opt/fc/oracle/migrations postgres \
    "host=127.0.0.1 port=5432 user=postgres dbname=footballclips sslmode=disable" up
unset PGPASSWORD
PREV="$(readlink -f /opt/fc/current || true)"
ln -sfn "${REL}" /opt/fc/current
sudo systemctl restart fc-daemon
for _ in $(seq 1 30); do
    if curl -fsS http://127.0.0.1:8094/readyz 2>/dev/null | grep -q '"status":"ready"'; then
        echo "READY on ${SHA}"; exit 0
    fi
    sleep 2
done
echo "ERROR: not ready, rolling back to ${PREV}" >&2
if [ -n "${PREV}" ] && [ -d "${PREV}" ]; then ln -sfn "${PREV}" /opt/fc/current; sudo systemctl restart fc-daemon; fi
exit 1
REMOTE

echo "[4/4] Done"
