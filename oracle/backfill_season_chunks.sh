#!/usr/bin/env bash
# Chunked 7-day score/schedule backfill using fc-ingest (-highlights=false, 0 push notifications).
# Safe for archive seasons (< 2026): INSERT/upsert only, zero delete/purge.
set -euo pipefail

BIN="${FC_INGEST_BIN:-/tmp/fc-ingest}"
ENV_FILE="${FC_ENV_FILE:-/opt/fc/.env}"

if [ -f "${ENV_FILE}" ]; then
    # Read DATABASE_URL / FC_DATABASE_DSN safely without executing shell syntax inside .env
    DB_URL="$(grep -m1 '^DATABASE_URL=' "${ENV_FILE}" | cut -d= -f2- || true)"
    if [ -z "${DB_URL}" ]; then
        DB_URL="$(grep -m1 '^FC_DATABASE_DSN=' "${ENV_FILE}" | cut -d= -f2- || true)"
    fi
    export DATABASE_URL="${DB_URL}"
fi

run_chunked() {
    local label="$1"
    local comps="$2"
    local start_date="$3"
    local end_date="$4"
    local min_season="$5"
    echo "=== [${label}] comps=${comps} ${start_date}..${end_date} min-season=${min_season} ==="
    local cur="${start_date}"
    while [[ "${cur}" < "${end_date}" || "${cur}" == "${end_date}" ]]; do
        local next
        next="$(date -u -d "${cur} +6 days" +%Y-%m-%d)"
        if [[ "${next}" > "${end_date}" ]]; then
            next="${end_date}"
        fi
        "${BIN}" -from "${cur}" -to "${next}" -comps "${comps}" -min-season "${min_season}" -highlights=false || {
            echo "[WARN] chunk ${label} ${cur}..${next} failed, continuing..." >&2
        }
        cur="$(date -u -d "${next} +1 day" +%Y-%m-%d)"
        sleep 1
    done
}

# Phase 1A: season=2026 European major leagues (opening MD 1..7)
run_chunked "2026-EUR-MAJOR" "PL,SA,PD,BL1,FL1,DED,PPL,SPL" "2026-08-01" "2026-10-18" 2026

# Phase 1B: season=2026 secondary European leagues + Mexico
run_chunked "2026-EUR-SEC" "BEL1,ENG2,TUR1,MEX1" "2026-07-01" "2026-11-30" 2026

# Phase 1C: season=2026 Indonesia opening
run_chunked "2026-IDN" "IDN" "2026-07-01" "2026-09-10" 2026

# Phase 1D: season=2026 European, Asian & domestic cups
run_chunked "2026-CUPS" "CL,EL,ECL,ACL,ACL2,CDR,CIT,DFB,EFL,FAC" "2026-07-01" "2026-12-05" 2026

# Phase 1E: season=2026 Americas leagues & cups
run_chunked "2026-AMERICAS" "MLS,BRA,ARG,LIB,SUD" "2026-01-01" "2026-10-31" 2026

# Phase 1F: season=2026 international windows
run_chunked "2026-INTL" "CNL,UNL,REC,WCQ_AFC,WCQ_CAF,WCQ_CONCACAF,WCQ_CONMEBOL,WCQ_UEFA" "2026-01-01" "2026-11-20" 2026

# Phase 1G: season=2025 archive missing cup rounds & international (INSERT-only, 0 deletes)
run_chunked "2025-CUPS" "CDR,CIT,DFB,FAC" "2025-07-01" "2026-05-31" 2025
run_chunked "2025-INTL" "CNL,UNL" "2025-01-01" "2026-06-30" 2025

echo "=== BACKFILL COMPLETE ==="
