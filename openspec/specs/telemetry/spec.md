# Telemetry Specification (`web/src/app/telemetry/` & `core-go`)

## Purpose
Defines observability, per-match waterfall diagnostic traces, and real-time pipeline health contracts between `fc-daemon` and the Next.js Telemetry Hub.

## Requirements

### Requirement: Mandatory Per-Match Waterfall Diagnostics
Every match highlight discovery execution MUST emit and persist a structured waterfall trace containing:
1. `[CHANNELS]`: Official club, league, and broadcaster targets queried.
2. `[CANDIDATES]`: Discovered videos (`video_id`, `title`, `channel_handle`, `duration_seconds`, `is_embeddable`, `watchability_pct`).
3. `[AI_VERDICTS]`: Per-candidate AI reranking score (`0-100`) and rationale, or `[DETERMINISTIC_FALLBACK]` verdict if AI Gateway is unreachable.
4. `[OUTCOME]`: Final state (`LINKED`, `NOT_FOUND`, `COOLDOWN_PROTECTED`), linked video ID, and worldwide watchability percentage.

### Requirement: Strict English Telemetry & Coverage Metrics
- All telemetry logs, event labels, and UI diagnostics MUST be strictly English.
- Telemetry Hub `/telemetry` MUST support one-click Google Admin Sign-In (`fc-session` authorized against `ADMIN_ALLOWED_EMAILS`) alongside Cloudflare Zero Trust Access without manual token entry, and surface clear CORS/network diagnostics on `Failed to fetch`.
- Telemetry Hub (`CoverageMetricsDeck`, `LiveScoresPipelineView`, `GroupedWaterfallsView`) MUST compute competition coverage, highlight hit-rate, and live sync cadence from PostgREST without dumping raw unbounded table rows.
- Loading states MUST use 1:1 structural shimmer skeletons (`TelemetrySkeleton.tsx`), never circular spinners.

### Requirement: Self-Hosted Prometheus, Alertmanager & Synthetic Probes ($0 SLO)
- Self-hosted Prometheus (`oracle/prometheus.yml`) MUST scrape `fc-daemon` (`host.docker.internal:8094/metrics`), `caddy` (`caddy:2020/metrics`), and `postgres-exporter` (`postgres-exporter:9187`) every `30s`.
- Alertmanager (`oracle/monitoring/alertmanager.yml` & `alert_rules.yml`) MUST route `FcDaemonDown`, `HighHttp5xxRate`, `PostgresDown`, `HighApiLatencyP95`, and `HighlightPipelineStalled` to `discord-ops` with `send_resolved: true`.
- `.github/workflows/synthetic-uptime.yml` MUST probe public web, PostgREST `/competitions?limit=1`, Gateway `/livez`, `/readyz`, and `/v1/affiliate/offer?country=US` every 15 minutes.
- `load-tests/k6-read-smoke.js` MUST enforce `http_req_duration p(95)<400` and `http_req_failed rate<0.01`.

### Requirement: Telemetry UI Theme and Compact Controls
- Every Telemetry screen MUST use the Obsidian palette via `app/telemetry/theme.ts` (ok = Volt, info = cyan, warn = amber, error = red); rainbow Tailwind palettes and off-token hex colors are forbidden.
- The pipeline flow graph sits directly under the quota card; the week picker lives inside the single merged filter bar (search, view, week, status). Filters MUST NOT be horizontally scrolling chip rows: weeks use `WeekPicker` (dropdown with older/newer arrows; "All weeks" shows one compact row per week, one open at a time), platforms and verdicts use segmented controls.
- The access gate is a minimal owner-only card (Google, Cloudflare, Tailscale) without explanatory copy.
- WebSub pushes show the real channel name (event attribute or taxonomy lookup by channel id) and never a placeholder label.
- Analytics KPIs render as `KpiTile`s fed by real metrics only; the quota card shows used, remaining and reset time (WIB).
- YouTube quota is read automatically from Google Cloud Monitoring (`quota/rate/net_usage`, `youtube.googleapis.com/default` bucket) every 5 minutes and reconciled as `max(daemon counter, Google)`; the telemetry `quota` block exposes `hits_today`, `limit`, `remaining`, `pt_date`, `resets_at`, `hours_until_reset`, `is_exhausted`, `search_hits`, `search_limit`, `source` (`cloud_monitoring` or `daemon_counter`) and `synced_at`. `search.list` is metered in its own daily bucket and is reported separately, never added to units. Manual baselines are forbidden.
- The quota card shows the absolute reset time from `resets_at` in WIB (Pacific midnight, 15:00 WIB in winter) with a countdown, the data source and the sync age.
- The Analytics tab has one toolbar (global range `24h | 7d | 30d | All`, platform, exclude-device) and a five-section nav (Overview, Sessions, Revenue, Health, Devices) that shows one section at a time; every panel uses the shared `SectionCard` shell with sentence-case titles.
