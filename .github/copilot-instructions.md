# Android/Kotlin Development Rules

## 1. Master Android & Web Standards
Applies strictly to **`composeApp` / `androidApp` (Android Native)** and **`web` (Next.js Web & Telemetry Hub)**:

### Hard Code Constraints & Line Budget Limits
- **Maximum File Length**: **250 lines** (Hard ceiling: **300 lines** including imports and comments).
- **Maximum Composable / Function Length**: **40 lines**. If a composable exceeds 40 lines, decompose into dedicated sub-composables.
- **Maximum ViewModel Length**: **150 lines**. ViewModels are pure state orchestrators; offload business logic to Domain UseCases and data mappers.
- **Decomposition Invariant**:
  - `FeatureScreen.kt`: Stateful Route + Stateless Root layout (~80–120 lines).
  - `FeatureComponents.kt`: Reusable sub-composables (~100–150 lines).
  - `FeatureState.kt`: `UiState`, `UiAction`, `UiEffect` definitions (~40–80 lines).
  - `FeatureViewModel.kt`: State orchestration & UseCase invocation (~80–120 lines).

### Code Hygiene & Static Analysis
- **Zero Wildcard Imports**: `import foo.*` is strictly forbidden. Every import must be explicit.
- **Zero Dead Code / Unused Imports**: All unused imports must be stripped before finalizing any edit.
- **Mandatory Trailing Commas**: Required on all multi-line parameter lists, argument calls, and collection literals.

### Modern Architecture & Multiplatform Layering
- **Clean Architecture**:
  - **Presentation Layer**: Stateless composables with hoisted state, ViewModels, `UiState`, `UiAction`, `UiEffect`.
  - **Domain Layer**: Pure Kotlin in `commonMain` with ZERO `android.*` or `androidx.compose.*` dependencies. Single-action UseCases with `operator fun invoke`.
  - **Data Layer**: Repositories, Remote Sources (Ktor 3), Local DB (Room KMP / DataStore KMP), DTOs, explicit mappers (`toDomain()`, `toEntity()`).
- **Reactive State Management (MVI + Flow)**:
  - Single immutable `UiState` with sensible defaults.
  - Sealed interface for `UiAction`.
  - Buffered channel `Channel<UiEffect>(Channel.BUFFERED).receiveAsFlow()` for single-shot side effects.
  - Expose `StateFlow` via `stateIn(scope = viewModelScope, started = SharingStarted.WhileSubscribed(5_000), initialValue = ...)`.
  - Suspend functions must be main-safe (`withContext(ioDispatcher)`).
- **Compose Multiplatform UI Guidelines**:
  - Stable list keys: Always pass stable keys to `items(..., key = { it.id })`.
  - Use `kotlinx.collections.immutable.ImmutableList` / `ImmutableSet` for stable collections.
  - Defensive edge-to-edge system insets (`statusBarsPadding()`, `navigationBarsPadding()`, `safeDrawing`).
  - Window-centric adaptive layouts following Google Android 17 (API 37 / 2026) 5 Width (`Compact <600`, `Medium 600–839`, `Expanded 840–1199`, `Large 1200–1599`, `ExtraLarge >=1600`) × 3 Height (`Compact <480`, `Medium 480–899`, `Expanded >=900`) breakpoints via `LocalWindowSizeProfile` (`WindowSizeProfile`).
  - Material 3 Adaptive navigation rule: Left Navigation Rail for `Medium (>=600.dp)` and above OR true Landscape (`Compact Height <480.dp && width >= 480.dp`); Bottom Floating Pill for `Compact Portrait (<600.dp && height >= 480.dp)` and Narrow Mini Cover (`width < 480.dp`).
  - Accessibility stress tolerance up to **`fontScale = 2.0f` (200%)**, dynamic resize state continuity (`rememberSaveable`), minimum **48.dp** touch targets (`Modifier.minimumInteractiveComponentSize()`), and meaningful `contentDescription` on interactive icons (`null` only for decorative icons).

### Official Google Android 17 (2026) Adaptive Window Matrix (12 Canonical Profiles)
| Canonical Window Profile | Width × Height (`dp`) | Width Class | Height Class | Highlights Columns | Fixtures Columns | Navigation, Filters & Sheets |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Compact Phone (Standard)** | `360 × 800` | `Compact (<600)` | `Medium (480–899)` | 1 column | 1 column | Bottom Floating Pill + Compact 2-row filters + Modal Bottom Sheet |
| **Flagship Tall Phone (Ultra/Pro XL)** | `412 × 915` | `Compact (<600)` | `Expanded (>=900)` | 1 column | 1 column | Bottom Floating Pill + Compact 2-row filters + Modal Bottom Sheet |
| **Fold Cover Screen (21:9 Narrow)** | `344 × 882` | `Compact (<600)` | `Medium (480–899)` | 1 column | 1 column | Bottom Floating Pill + Inset Padding + Modal Bottom Sheet |
| **Flip Outer Cover / Mini Widget** | `300 × 320` | `Compact (<600)` | `Compact (<480)` | 1 column | 1 column | Bottom Floating Pill (`width < 480dp` preserves full `300dp` content width) + Modal Bottom Sheet (`width < 600dp`) |
| **Multi-Window 1/3 Split-Screen** | `320 × 700` | `Compact (<600)` | `Medium (480–899)` | 1 column | 1 column | Bottom Floating Pill + Scrollable filters + Modal Bottom Sheet |
| **Phone Landscape / Flex Mode** | `844 × 390` | `Expanded (840–1199)` | `Compact (<480)` | 2 columns (Dual-pane) | 2 columns | Left Navigation Rail + Compact horizontal filters + Modal Side Sheet |
| **Desktop Freeform Window (Small)** | `500 × 600` | `Compact (<600)` | `Medium (480–899)` | 1 column | 1 column | Bottom Floating Pill + Scrollable filters + Modal Bottom Sheet |
| **Unfolded Foldable (Near-Square)** | `717 × 841` | `Medium (600–839)` | `Medium (480–899)` | 2 columns (`Adaptive(minSize = 220.dp)`) | 2 columns (`Adaptive(minSize = 300.dp)`) | Left Navigation Rail (`>=600dp`) + Single-row filter bar + Modal Side Sheet |
| **Tablet Portrait (10–11")** | `768 × 1024` | `Medium (600–839)` | `Expanded (>=900)` | 2 columns | 2 columns | Left Navigation Rail (`>=600dp`) + Single-row filter bar + Modal Side Sheet |
| **Tablet Landscape (10–11")** | `1024 × 768` | `Expanded (840–1199)` | `Medium (480–899)` | 3 columns (`Adaptive(minSize = 260.dp)`) | 2–3 columns (`Adaptive(minSize = 400.dp)`) | Left Navigation Rail + Web Filter Bar + Modal Side Sheet |
| **Large Tablet / Laptop (`Large`)** | `1280 × 800` | `Large (1200–1599)` | `Medium (480–899)` | 3–4 columns | 3 columns | Left Navigation Rail + Web Filter Bar + Modal Side Sheet |
| **External Monitor / Desktop (`Extra-Large`)** | `1600 × 900` | `ExtraLarge (>=1600)` | `Expanded (>=900)` | 4 columns (`maxWidth 1520.dp`) | 3 columns (`maxWidth 1520.dp`) | Left Navigation Rail + Centered `widthIn(max = 1520.dp)` + Modal Side Sheet |
| **Accessibility & Tier 3 Resize Stress** | `360×800` & `320×700` @ `fontScale = 2.0f`; `Compact -> Large` resize | Dynamic | Dynamic | Reflows without truncation | Reflows without truncation | Zero clipped CTAs at `2.0f`, `rememberSaveable` state preserved across resize |

### Typography, Readability & User-Facing Copy Standards
- **Minimum Readable Font Size (Web / Next.js)**: User-facing text MUST be at least `text-xs` (`12px`). Never use `text-[8px]`, `text-[9px]`, `text-[10px]`, or `text-[11px]` on readable UI copy, labels, timestamps, or disclosures.
- **Minimum Readable Font Size (Android / CMP)**: User-facing text MUST be at least `11.sp` (`12.sp`+ preferred for body/labels); never use `< 11.sp` on readable UI copy.
- **Zero Technical Jargon in User-Facing UI**: Never expose internal or technical labels such as `"YouTube Embed"`, `"Official Club Feed"`, `"Verified Broadcast"`, `"Boxscore"`, `"Spatial xG"`, `"Model Rating"`, `"Telemetry"`, `"PostgREST"`, `"Oracle"`, or `"competition feed"` to end users in Next.js or Android screens, or in UI previews (Telemetry Ops Hub `/telemetry` excluded).
- **Canonical App Brand Naming**: Always use `"Football Clips"` for OS launcher surfaces (Android launcher `app_name` and PWA `short_name`), `"Football Highlights & Clips"` as the full official brand name, `"FC"` for compact in-app surfaces (compact headers/navbars, widget `FC LIVE`), and `"FC Pro"` for membership tiers (`AppBrand` in Android, `SITE_NAME`/`SITE_SHORT_NAME`/`SITE_PRO_NAME` in Web, `brandFullName`/`brandProName` in Go). Never display `"Football Clips"` or `"FootballClips"` in in-app user-facing UI copy (OS launcher/app-drawer name excluded).
- **Team Color-Coding Parity**: All Match Centre statistics, momentum charts, xG comparisons, and event timelines MUST consistently color-code Home vs Away values using resolved distinct team colors (`homeColor` / `awayColor`) across both Web and Android.

---

## 2. General Development Guidelines
- **Language & Paradigms**: Kotlin is the primary language. Use idiomatic Kotlin, Coroutines, StateFlow, and modern declarative Compose patterns.
- **UI Framework**: Prefer Jetpack Compose for Android and Compose Multiplatform (CMP) for shared UI.
- **Kotlin Multiplatform (KMP)**:
  - Keep shared business logic, data models, repositories, and ViewModels in `commonMain`.
  - Do not introduce Android-specific or Java-specific imports into `commonMain`.
  - Place platform-specific code in `androidMain`, `wasmJsMain`, or appropriate platform source sets using `expect`/`actual` definitions cleanly.
- **Architecture & DI**:
  - Maintain the existing MVVM + Repository pattern with Koin dependency injection (`appModules`).
  - Prefer existing project patterns over introducing new frameworks unnecessarily.
  - Reuse existing dependencies before adding new ones.
- **API & Documentation**:
  - Do not invent library APIs.
  - When API/library behavior may have changed, consult Context7 MCP or authoritative documentation (`search_android_docs`).
  - Use `find-skills` to discover specialized agent skills when embarking on new task domains.
- **Code Modifications & Verification**:
  - Prefer surgical, incremental changes over large rewrites.
  - Do not modify unrelated files.
  - Verify compilation (`compileKotlinWasmJs` or `compileDebugKotlinAndroid`) after significant changes.

---

## 3. Project-Specific Guidelines (FootballClips)
- **Target SDK**: Compile & Target SDK 37 (AGP 9.4.0, Kotlin 2.4.21).
- **Gradle Configuration**: `android.newDsl=false` is required in `gradle.properties` when pairing Kotlin Multiplatform plugin with `com.android.application` in AGP 9.
- **Dynamic Track-Based Version Naming**:
  - Production track: `$major.$minor.$patch ($buildNumber)` e.g. `3.0.1 (89832569)`.
  - Beta / Alpha / Internal tracks: suffixed with `-beta.$buildNumber`, `-alpha.$buildNumber`, `-internal.$buildNumber`.
- **Historical Archive Immutability**:
  - Historical archive seasons (`season < 2026`) must remain immutable. Never run unconstrained delete/purge operations against archive records in PostgreSQL 16.
  - The database-level `protect_archive_matches` trigger silently rejects deletions on archive rows.
  - **Archive Competition Parity**: Whenever a new supported competition is added to the active season, its historical archive season (`season < active_season`) MUST also be ingested (e.g. via `fc-ingest -highlights=false -comps <CODE>`) so supported competitions in archive stay in 100% parity with the active season.
- **Secret Management**: Always use the `getSecret(key)` helper in `androidApp/build.gradle.kts` to fallback gracefully between `local.properties`, Gradle properties (`-PKEY=...`), and Environment Variables (`ENV['KEY']`).
- **RevenueCat Billing**: Ensure `BuildConfig.REVENUECAT_API_KEY` is checked for `isNotBlank()` before invoking `Purchases.configure(...)` in `FootballClipsApplication.kt`.
- **AdMob Next-Gen Native Ads**:
  - Use `com.google.android.libraries.ads.mobile.sdk.nativead.NativeAdView`.
  - Maintain `MediaView` dimensions of at least `120dp x 120dp` to adhere to Google AdMob policy guidelines.
  - Use `FIT_CENTER` scaling to preserve media aspect ratios.

---

## 4. Worker & Telemetry Standards
- **Logging Language**: Strictly English across all worker logs, event messages, subsystem actions, and telemetry UI. No Indonesian or informal phrases in production telemetry.
- **Fixture Synchronization Logging**:
  - Do NOT dump raw database records into the telemetry view or make unnecessary large database queries.
  - Log specific granular match operations:
    - `[NEW FIXTURE]`: New upcoming fixtures or newly added matches with kickoff time.
    - `[LIVE SCORE]`: Live score changes and goal alerts with live score.
    - `[KICKOFF]`: Kickoff events when a match moves into `IN_PLAY`.
    - `[FULL TIME]`: Final whistle events with full time score.
    - `[STATUS UPDATE]`: Explicit match status updates.
    - `[REGRESSION BLOCKED]`: Protection events preventing state reversals.
- **Highlight Pipeline Logging**:
  - Strictly adhere to the step-by-step trace:
    1. `[PROCESS]`: Search start with query and official club channel targets.
    2. Candidate detection: Number of valid candidate videos found per channel.
    3. `[AI EVAL]` / `[AI_ACCEPTED]`: AI reranking evaluation of candidates using Oracle VM AI Gateway (`jarvis-gateway:8080`, which forwards to free cloud providers; no local Ollama runs on the VM).
    4. `[FALLBACK SELECT]` / `[DETERMINISTIC_FALLBACK]`: Title regex ranking if the AI Gateway is busy or unreachable.
    5. `[LINKED]` or `[NOT FOUND]`: Final YouTube video ID linked and saved to PostgreSQL, or marked as unavailable.
- **Highlight MVP Priority (top product rule)**:
  - Highlights are the MVP. Every highlight (primary + backup) MUST be watchable in **>=99% of countries**.
  - Embeddability is a bonus only; a non-embeddable official video is valid.
  - To the user: NEVER serve a video blocked in their country; among watchable videos prefer the embeddable one; otherwise open it on YouTube.
  - Audits, repairs, backfills and re-syncs MUST NOT send push notifications. Highlight pushes come only from a genuinely new live-pipeline find.
  - Official channels, competitions and team aliases belong in PostgreSQL per season, never hardcoded.
  - **Coverage is a set, not a pair**: a match keeps up to 8 videos (primary, backup, then `ALTERNATE` rows in `match_videos`, mirrored into `matches.alt_videos`). The >=99% target is measured on the union of the whole set (`MeetsCoverageTarget`). Web and Android pick, per viewer country, the first video open there (embeddable first); if none is open the highlight is hidden. Alternates are filled from the catalog without extra YouTube search and never trigger a push.
  - **Positive evidence only**: a video may be linked only if it comes from a league/rights-holder channel with a highlight keyword or a `Team score Team` title, or if the Gemini verifier (`gemini-4-hydrogen` -> `gemini-3.8-flash` -> `gemini-3.7-flash` -> `gemini-3.1-flash-lite`, free tier only, 200 calls/day) says `full_highlight`. Shorts, interviews, single-goal clips and round recaps are rejected. The audit never cuts a link only because the verifier is busy or unsure.
  - YouTube URL video input exists only in the Gemini API; local VM models cannot read video (4 ARM cores, no GPU) and downloading YouTube video is forbidden.
- **Embeddable Rules (Highlights vs Shorts)**:
  - **Match Highlights**: Soft Preference only (country coverage ranks first, embeddability breaks ties; `filterPlayableEmbeds` demotes unplayable `/embed/` to `false` without rejecting the video).
  - **YouTube Shorts**: Strict 100% Embeddable Hard Gate (`shorts_embeddability.go` rejects any Short where `!IsEmbeddable`, `/embed/` probe fails, `WatchabilityPct < 50%`, or `DurationSeconds > 180s`).
- **YouTube Highlight Pipeline Integrity & Coverage Invariant (MVP Core)**:
  - Every active competition in `public.competitions` MUST have verified official primary/backup channels AND mapped rights-holder broadcasters in `public.broadcasters` (never restrict `broadcasters.competitions` to international breaks only).
  - Channel upload failover (`fetchUploadsPlaylistAPI`) MUST request `maxResults=50` so high-volume cup matchdays (`FAC`, `CDR`, `DFB`, `CIT`, `EFL`) are never truncated.
  - Every active competition language MUST have its native highlight keyword (`competition_feeds.highlight_keyword`, including Arabic `"ملخص"`) and club aliases (`team_aliases`) in the database.
  - Weekly finished-match highlight coverage dropping below `80%` triggers an explicit daemon warning (`[COVERAGE_ALERT]`).
- **Sync Intervals & YouTube Quota Tiering**:
  - Live matches: 1 minute (60s) tick for semi-live score and status updates, executed exclusively on Oracle VM (`footballclips-operations`). Cloud Run `fc-worker-sync` remains paused to eliminate dual-writer race conditions.
  - YouTube Data API v3 quota: Google meters two separate daily buckets for this project, 60,000 default units and 50,000 `search.list` calls (1 each, since June 2026). Usage and limits are read from Cloud Monitoring / Service Usage; never estimate them, and never repeat a search for a video that has not been uploaded.
  - Kickoff within 45 minutes: 30 minutes.
  - Standard idle / off-peak: 2 hours.
  - YouTube Highlight Scraping: Runs only after match status is `FINISHED` under 4-tier quota guardrails (Tier 1: 30m, Tier 2: 2h, Tier 3: 6h, Tier 4: 24h).
- **Mandatory Backward Compatibility & Database Architecture**:
  - All operational datastores, daemon pipelines, and clients are unified on **PostgreSQL 16 + PostgREST + Caddy on Oracle VM (`edge.fc.dirzaaulia.com`)**.
  - The legacy cloud Supabase project (`eiomktvavndorazreyba.supabase.co`) is officially **DECOMMISSIONED**. All AI models MUST strictly refer to the datastore as **PostgreSQL 16 / PostgREST (Oracle VM)** and never use "Supabase".
  - Active endpoint tiers:
    1. Transitional Cloudflare Edge tier (`fc-edge-proxy.dirzaaulia11.workers.dev`): routed to PostgreSQL 16 on Oracle VM.
    2. Production Caddy / PostgREST tier (`edge.fc.dirzaaulia.com`): serves public PostgREST endpoints directly with client JWT stripping (`header_up -Authorization`).

---

## 5. Android Production Deployment & In-App Update Rules
Whenever the user instructs this agent or any other AI agent with deployment commands:

### Command Grammar & Priority Mapping
1. **"deploy production force update"**:
   - **Target**: Google Play Production Track (`track=production`).
   - **In-App Update Mode**: Priority **`5`** (`AppUpdateType.IMMEDIATE`).
   - **User Experience**: Google Play displays a mandatory, full-screen blocking modal preventing app usage until updated.
   - **Execution**: Run `core-go/bin/fc-deploy --production --force` (or `fc-deploy --production --priority 5`).
2. **"deploy production show update prompt"**:
   - **Target**: Google Play Production Track (`track=production`).
   - **In-App Update Mode**: Priority **`2`** (`AppUpdateType.FLEXIBLE`).
   - **User Experience**: Google Play displays an optional update sheet with [Update] and [No thanks]. If accepted, it downloads in the background while the user continues using the app, and displays a "[Restart App]" dialog once downloaded.
   - **Execution**: Run `core-go/bin/fc-deploy --production --prompt` (or `fc-deploy --production --priority 2`).
3. **"deploy production update level <0-5>"** (e.g. `level 0`, `level 4`, `level 5`):
   - **Target**: Google Play Production Track (`track=production`).
   - **In-App Update Mode**: Explicit numeric priority `0`, `1`, `2`, `3`, `4`, or `5`:
     - `0`: Silent / Default (standard Google Play background auto-update, no in-app prompt).
     - `1`: Low priority (no in-app prompt unless stale).
     - `2`: Standard flexible prompt (features and routine fixes).
     - `3`: Important flexible prompt (escalates to immediate after 14 days).
     - `4`: Immediate force update (major redesigns or breaking changes).
     - `5`: Immediate force update (critical zero-day security or API decommission).
   - **Execution**: Run `core-go/bin/fc-deploy --production --priority <N>`.
4. **"deploy internal"**:
   - **Target**: Google Play Internal Testing Track (`track=internal`).
   - **Execution**: Run `core-go/bin/fc-deploy --internal`.

### Deployment Safety Invariants
- Never deploy without verifying `./gradlew :androidApp:compileReleaseKotlin` pre-flight check.
- Never hardcode or reuse a `versionCode`. Always increment `VERSION_BUILD` in `version.properties` to ensure strict monotonicity.

---

## 6. Backend Enterprise Architecture & Micro-Daemon Standards
Applies strictly to the Golang 1.23+ micro-daemon (`core-go/`) running natively on Oracle VM:

### Hexagonal Architecture & Clean Code
- **Zero Untyped Dictionary Passing**: Pure domain entities with strict Go structs (`MatchFixture`, `CandidateVideo`, `CandidateEvaluation`, `ShortsCandidate`). Zero `map[string]any` passing across use cases.
- **File Length Budget**: Target **250 lines**, hard ceiling **300 lines** per Go file. Functions max **40 lines**.
- **Hexagonal Layering**:
  - **Domain Layer (`domain/`)**: Pure business logic, geo-cutoff algorithms, cooldown rules. Zero network or DB imports.
  - **Use Cases Layer (`usecases/`)**: Single-action interactors (`SyncScoresUseCase`, `FindHighlightUseCase`, `IngestShortsUseCase`).
  - **Ports & Adapters (`adapters/`)**: Abstract protocols and concrete adapters for ESPN, YouTube API/RSS, Oracle VM AI Gateway, and PostgreSQL.
- **Fail-Safe Defensive Parsing**: Comprehensive JSON validation with explicit error wrapping (`fmt.Errorf("...: %w", err)`).

### Per-Match Waterfall Diagnostics & Telemetry
- **Mandatory Granular Telemetry**: Every match highlight search MUST emit a structured waterfall trace containing:
  1. `[CHANNELS]`: Official club, league, and broadcaster targets queried.
  2. `[CANDIDATES]`: Complete list of discovered videos (ID, title, channel handle, duration, upload age).
  3. `[AI_VERDICTS]`: Per-candidate evaluation result (score 0-100, AI rationale, or deterministic regex fallback).
  4. `[OUTCOME]`: Final video ID linked, duration, and worldwide watchability percentage.
- **Telemetry UI Integration**: Persisted directly to PostgreSQL/PostgREST on Oracle VM for rendering in Next.js Telemetry Hub.

### Fault Isolation & Execution Reliability
- **Task Granularity**: Individual matches run as isolated tasks with strict context timeouts (`context.WithTimeout(ctx, 45*time.Second)`).
- **Idempotency & Circuit Breaking**: Cooldown guardrails prevent duplicate scraping. If AI Gateway is unreachable, fall back to deterministic scoring with zero latency.

---

## 7. Universal AI Agent 4-Gate Engineering Workflow (Industry Grade)
All AI models and autonomous agents working in this repository (Claude, Cursor, Copilot, Gemini, Antigravity) MUST strictly enforce the following 4-Gate Quality & Invariant pipeline before declaring any task complete or committing changes:

### Gate 1: Pre-Flight Invariant Checks
1. **File Length Budgets**:
   - Android/CMP & Web: Max **250 lines** (hard ceiling **300 lines**).
   - Composable function: Max **40 lines**.
   - ViewModel: Max **150 lines** (orchestrator only).
   - Golang: Max **250 lines** (hard ceiling **300 lines**), functions max **40 lines**.
2. **Zero Wildcard Imports**: `import foo.*` is strictly forbidden. Explicit imports only.
3. **Mandatory Trailing Commas**: Required on all multi-line parameter lists, argument calls, and collection literals.
4. **Historical Archive Immutability**: Seasons `< 2026` must remain immutable. Never run unconstrained delete/purge operations against archive records in PostgreSQL 16 (`protect_archive_matches`).
5. **Zero Secret & IP Exposure**: Never hardcode production IP addresses (`168.110.196.30`) or plain-text credentials. Always read from environment variables or `getSecret()`.
6. **Lean Database Storage**: Never persist tactical boxscore coordinates, formations, statistics, or editorial stories to PostgreSQL `matches`. Stream them 100% on-demand from ESPN API.
7. **Zero Mock/Fake Production Config Invariant**: Never commit or ship mock, dummy, or placeholder credentials/configs (`footballclips-mock`, `1234567890`, `AIzaSyMock`, test AdMob IDs, or fake endpoints) in runtime or release files (`androidApp/google-services.json`, `local.properties`, `.env.local`, `oracle/`). Release builds and `eng-gate` (`ENG010`) enforce real `highlightdata` Firebase config.

### Gate 2: Planning, OpenSpec SDD & Approval Gate
1. For any multi-file refactoring, architectural shift, or feature introduction, generate or update a structured Implementation Plan Artifact (`...plan.md`) and Walkthrough Artifact (`walkthrough.md`).
2. **Context-Aware Real UI Preview Gate & Design System Sync (`docs/DESIGN_SYSTEM.md`)**:
   - **Android / Compose Multiplatform UI**: ALWAYS show **real compiled Android UI previews** — Roborazzi compiled Compose PNG snapshots (embedded inline via base64 so images always render cleanly) and/or Android Compose Preview sidecar `@Preview` renders. NEVER show fake HTML mockups for Android UI.
   - **Next.js Web UI**: Show real Web previews (Playwright Chromium screenshots or live Next.js / Tailwind renders).
   - Keep `design-tokens/theme.tokens.json`, `docs/DESIGN_SYSTEM.md`, `DesignTokens.kt`, and `design-tokens.css` synchronized via `cd design-tokens && npm run build`.
   - Verify UI changes with Roborazzi snapshots (`verifyRoborazziAndroidHostTest`) on Android and Playwright on Web.
3. **Spec-Driven Development (`OpenSpec`)**: Maintain living specifications in `openspec/specs/{backend,telemetry,android,web}/spec.md` and frozen PostgREST contracts in `openspec/specs/contracts/*.schema.json`. Significant feature changes or competition expansions MUST be proposed/applied via `openspec/changes/` and synced back to `openspec/specs/`.
3. **New Competition Onboarding**: Follow `docs/NEW_COMPETITION_CHECKLIST.md` end-to-end (ESPN feasibility, `/embed/` playability audit, PostgreSQL migration, club/channel audit, Go daemon, Web & Android fallbacks).
4. Clearly highlight architectural trade-offs, security invariants, and user experience.
5. Never introduce breaking changes to active endpoint tiers (Transitional Cloudflare Edge, Production Caddy / PostgREST).
6. **Data Feasibility & Real-Data-First Invariant**: Before proposing or building any feature, verify upstream API fields (`ESPN`, `YouTube`, `PostgREST`, `RevenueCat`, `AdMob`). Never synthesize fake spatial coordinates (`defaultX`/`defaultY`), fake match scores/events, or fake metrics when upstream feeds omit them—hide unavailable spatial tabs and present real available data (Formation Pitch + Boxscore Tactical Efficiency). Keep `openspec/specs/{backend,telemetry,android,web}/spec.md` synced on every behavioral change.
7. **Complete End-to-End Execution & Thorough Research Invariant**: For every feature recommended, implemented, or under discussion, perform thorough end-to-end research across all affected layers (`Backend Go`, `Android/CMP`, `Next.js Web`, `PostgreSQL/PostgREST`, `CI/CD`) before proposing or coding, and execute the solution completely from start to finish — never ship partial, half-wired, or single-platform fixes.
8. **External Account & Credential Prerequisite Invariant**: Before implementing any integration requiring an external merchant/partner account, API key, affiliate ID, or webhook secret from the user (e.g., Fanatics/Impact, new ad/payment providers), stop and inform the user of the exact account registration steps and environment/secret keys required first — never fabricate dummy links, mock partners, or placeholder adapters.

### Gate 3: Automated Quality & Compilation Verification
Before presenting completion, execute and verify all applicable automated gates:
1. **Kotlin Multiplatform**: `./gradlew :composeApp:compileAndroidMain` MUST succeed with 0 errors.
2. **Android Release**: `./gradlew :androidApp:compileReleaseKotlin` (for deployments).
3. **Next.js Web**: `npm run build` in `web/` MUST compile all routes with 0 errors.
4. **Golang Backend**: `cd core-go && go test ./...` MUST pass 100% of tests.
5. **UI & End-to-End Visual Verification**: Any UI/canvas change MUST be verified with real rendered UI tests (Playwright Chromium E2E against `web/out/` + live/deployed visual inspection for Web; Compose UI test + Roborazzi snapshot verification for Android) — never rely on compile/unit checks alone.

### Gate 4: Documentation & Multi-Agent Mirror Invariant
Whenever rules, architectural standards, or workflows are updated:
- The authoritative rules reside in `AGENTS.md`.
- Mirror all rules to `CLAUDE.md`, `.cursorrules`, and `.github/copilot-instructions.md` so every AI assistant executes with identical consistency and zero regression drift.

---

## 8. Golang Core Micro-Daemon & Full-Stack E2E Testing Standards (2026)
Applies strictly to `core-go/` and cross-platform verification:

### Golang 1.23+ Clean Architecture
- **Directory Layout**: `cmd/` (entrypoint <100 lines), `domain/` (pure entities & models), `usecases/` (single-action interactors), `adapters/` (`postgres`, `espn`, `youtube`, `aigw`, `websub`, `fcm`, `edge`), `ports/`.
- **Database Driver**: `jackc/pgx/v5` with connection pooling (`pgxpool`) and binary protocol.
- **HTTP Routing & Logging**: Standard library `net/http` modern routing, structured logging with `log/slog`.
- **Hard Code Constraints**: Max **250 lines** per file (hard limit **300 lines**). Functions max **40 lines**. Table-driven tests with `-race`.
- **Error Handling & Concurrency**: Explicit error wrapping (`fmt.Errorf("...: %w", err)`). All network/DB calls MUST take `context.Context` with explicit timeout. Zero global variables.

### Full-Stack 4-Layer E2E Testing Pipeline
- **L1 Contract Tests**: Frozen PostgREST JSON schema contracts verified across Android DTOs, Web types, and Go models.
- **L2 Pipeline Integration**: PostgreSQL container + recorded ESPN & YouTube replay suites.
- **L3 Domain & Parity Replay**: Accelerated parity test verifying Go domain entities and highlight reranking against golden replay datasets.
- **L4 UI E2E**: Single-command orchestrator `core-go/bin/e2e-runner --all` verifying Android Compose UI and Next.js Web under 8-minute remote device execution budget.

---

## 9. Industry-Grade UI/UX, Zero-Emoji Invariant & Tactical Canvas Standards
Applies strictly to both Web (Next.js OTT) and Android Native (CMP):

### Strict Zero-Emoji Invariant
- **Zero Unnecessary AI Jargon / Unverified Claims**: Never invent or render inflated buzzword badges/labels (e.g., `HD`, `1080p60`, `60FPS HD`, `Verified Broadcast`, `Official Verified Highlights`, `Verified Sports Intelligence`, `Algorithmic`, `9.8 HYPE SCORE`, `99.8% Confidence`, `Opta`) or claim `European`-only scope when covering global competitions. Use plain, factual product copy.
- **Zero Raw Emojis**: Never render raw Unicode emojis (such as ⚽, 🟥, 🟨, 🔄) in production user interfaces, scoreboard feeds, match events, timeline scrubbers, or editorial stories.
- **Vector Icons Only**: All match events and statuses must be rendered using dedicated, sharp vector SVG / Compose vector icons with explicit design token colors:
  - Goals: Vector soccer ball icon with Volt Lime (`#DFFF00`) tint and subtle glow.
  - Cards: High-contrast rectangular card glyphs (Rose `#FF2E4D` / Amber `#F59E0B`).
  - Substitutions: Modern dual-arrow exchange glyph (`ArrowLeftRight`, Sky Blue `#38BDF8`).

### Zero Circular Spinner Invariant (100% Shimmer Skeletons)
- **Zero Circular Progress Spinners**: Plain circular indicators (e.g. `CircularProgressIndicator`, `animate-spin` circular borders) are strictly forbidden for content loading.
- **1:1 Structural Twin Skeletons**: Every screen and list item MUST use an exact 1:1 structural shimmer skeleton matching the dimensions, border radii, badge placements, and layout of the real content.
- **Acoustic Buffering Shimmer**: Media player buffers must use a 16:9 shimmer skeleton with animated acoustic equalizer bars and Volt play glyph.

### Industry-Grade 2D Tactical Pitch Canvas & Heat Map Standards
- **Obsidian Dark Turf**: Never use casual green turf colors. The tactical pitch must adhere to the Obsidian theme with dark tactical alternating bands (`#0B0C10` and `#111318`), subtle white pitch lines (`rgba(255, 255, 255, 0.22)`), and deep inner vignette shadows.
- **Zone 14 Danger Corridor**: Always highlight the pivotal central zone outside the penalty box (Zone 14) with a subtle dashed Volt Lime boundary (`#DFFF00` 4% opacity fill, 30% dashed stroke) to convey professional analytical depth.
- **Gaussian Density Heatmap Field**: Action heatmaps must use multi-stop radial Gaussian density fields (`#DFFF00` Volt hotspot -> `#F59E0B` -> team color -> `#38BDF8` -> transparent) rather than basic blurry circles.
- **Analytical HUD & Territorial Tilt**: Always provide an analytical HUD inset displaying activity density calibration (`Low / Med / High`) and computed field territorial tilt percentage (`Home % - Away % Tilt`).

---

## 10. Enterprise Policy Engine (`eng-gate`) & ARIA Multi-Agent Blueprint
- **Auto-Discovery**: `ARIA.md` (compact ARIA boot entrypoint `<= 2200` chars), `blueprint/aria/ENTERPRISE_PLAYBOOK.md`, `.agents/blueprint.json`, `policy.yaml`, and `blueprint/core/constitution.yaml` define this workspace's `$0` enterprise engineering standard for ARIA and coding assistants.
- **Unified Policy CLI (`core-go/cmd/eng-gate`)**:
  - `cd core-go && go run ./cmd/eng-gate check --root ..` (L0 file budgets, `ENG008` `<= 40L` function ratchet via `.eng-gate-func-baseline.json`, `ENG009` 40-char workflow SHA pins, `ENG010` secret & release test-ad fallback guardrails, `ENG011` web minimum 12px font guard, zero wildcards/spinners/emojis/legacy literals, OpenSpec & agent mirror checks)
  - `cd core-go && go run ./cmd/eng-gate update-baseline --root ..` (re-locks `.eng-gate-func-baseline.json` ratchet after intentional refactors)
  - `cd core-go && go run ./cmd/eng-gate sync-agents --root ..` (synchronizes `AGENTS.md` -> `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`)
  - `cd core-go && go run ./cmd/eng-gate verify-openspec --root ..` (validates OpenSpec metadata, specs, and Draft 2020-12 JSON Schema validation against `fixtures/*.json`)
- **Supply Chain, Operations & `$0` Observability**:
  - All GitHub Actions workflows (`.github/workflows/*.yml` and starter-pack templates) MUST pin third-party actions to full 40-char commit SHAs (`ENG009`).
  - Self-hosted Prometheus + Alertmanager (`oracle/prometheus.yml`, `oracle/monitoring/`), daily verified DR (`oracle/backup_postgres.sh` & `oracle/verify_backup_restore.sh`), `.github/workflows/synthetic-uptime.yml`, `load-tests/k6-read-smoke.js`, and `docs/PRODUCTION_CUTOVER_RUNBOOK.md` govern production readiness at `$0`.
- **Security Automation**: secret scanning (`.gitleaks.toml`, `lefthook.yml`), workflow audit (zizmor), and the Firebase Android key lock (`infra/gcp/` OpenTofu, `scripts/security/bootstrap-gcp.sh`, `infra-drift.yml`, keyless Workload Identity Federation) are documented in `docs/SECURITY_AUTOMATION.md`. Never store a Google service-account key file; never add a Gitleaks allowlist commit without confirming the key is revoked.
- **Office / New Repo Bootstrap**: Use `blueprint/starter-pack/init-blueprint.ps1` (Windows) or `init-blueprint.sh` (POSIX).





