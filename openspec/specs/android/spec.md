# Android KMP Specification (`composeApp/` & `androidApp/`)

## Purpose
Defines Kotlin Multiplatform (KMP) architecture, MVI state contracts, dynamic backend-driven competition support, inline playback, and UI invariants.

## Requirements

### Requirement: Clean MVI & Multiplatform Layering
- `commonMain` MUST contain zero `android.*` or `java.*` imports.
- ViewModels MUST remain $\le 150$ lines, exposing immutable `UiState` via `StateFlow` (`SharingStarted.WhileSubscribed(5_000)`), sealed `UiAction`, and single-shot `Channel<UiEffect>(Channel.BUFFERED)`.
- All Compose files MUST stay $\le 250$ lines (hard ceiling 300), composables $\le 40$ lines, zero wildcard imports, and mandatory trailing commas.

### Requirement: Dynamic Backend-Driven Competitions
- Home, Fixtures, Filters, and Standings screens MUST derive active competitions dynamically from PostgreSQL `competitions` (`is_active = true`, ordered by `display_order`).
- `LeagueUtils.kt` and `StandingsQualification.kt` provide graceful display-name and qualification-zone fallbacks without gating or hiding newly added backend competitions.

### Requirement: Playable Shorts & Live Match UX
- Shorts feed MUST query `order=published_at.desc,hype_score.desc` and play inline via `YouTubePlayerView` without `NOT_EMBEDDABLE` errors.
- `HomeLiveMatchSection` MUST auto-advance horizontally on `LazyRow` every 4s when multiple live matches are active, pausing whenever `listState.isScrollInProgress` is true.
- Zero raw Unicode emojis and zero `CircularProgressIndicator` in production UI; vector icons and 1:1 shimmer skeletons only.

### Requirement: Play Policy, Privacy Consent, Smart Ad Fallback & Tactical Parity (Phase 5)
- **Privacy & Consent**: `ConsentController` + `MainActivity` + `FootballClipsApplication` MUST expose UMP consent revocation (`Privacy Settings`), apply Consent Mode v2 defaults + `cachedConsent` in `Application.onCreate()`, forward `AppAnalyticsImpl` events to `FirebaseAnalytics`, and ship real `highlightdata` `google-services.json` (zero mock configs).
- **Billing & Ads Hygiene**: Paywall MUST display dynamic subscription recurrence, billing disclosures, and clickable `/terms` & `/privacy` URLs, and immediately update ad-removal state upon entitlement activation. Release builds MUST contain zero test ad ID fallbacks (`.ifBlank` + `AdConfiguration.TEST_*` forbidden by `ENG010`).
- **Smart AdBlocker Fallback**: When Private DNS / adblock blocks AdMob (`AdBlockerDetector`), UI MUST render first-party `FirstPartyFallbackAdCard` / `BannerFallbackAdView` fed by `AffiliateOfferRepository` (`affiliate-offer.schema.json`).
- **Widget, Tactics, Geo & Verification Gates**: Glance Live Scores Widget (`LiveScoresGlanceWidget`, home-screen name `FC LIVE`) shows up to 5 rows (live matches first, then recent results), fetches a 15-row window so live rows are never pushed out, refreshes via FCM/WorkManager (15-minute floor) and is discoverable through the system widget picker description (`widget_live_scores_description`); Match Center filters 2D pitch tabs honestly by real data availability; `GeoCountryResolver` (`GET /v1/geo`) + `TelephonyManager` resolve real country without hardcoded `"US"` fallbacks; Kover enforces `minBound(30)` coverage and Roborazzi guards UI visual snapshots.

### Requirement: Card Thumbnail Matches the Played Video
Highlight card thumbnails SHALL show the video the player will start with: the primary highlight unless it is blocked in the user's country or not embeddable and the backup can play. Android uses `Match.playableVideoId()` (`MatchPlayback.kt`), the same `resolvePlayableVideoId` rule as `resolveInitialPlaybackConfig`.

#### Scenario: Primary not embeddable, backup playable
- **WHEN** the primary video is not embeddable and a playable backup exists
- **THEN** the card thumbnail uses the backup video id


- Standings rows never ellipsize the team name (it scrolls slowly when too wide) and never clip the last-five form: letter badges when they fit, colored dots otherwise.
- House ad slots take turns (followed club, another club, Pro) so neighbouring slots differ. A native ad is kept per list slot and reused on scroll-back; a cancelled banner request is not a failed fill.

### Requirement: Region Locked Highlights Are Hidden
Highlight lists SHALL show a match only when its primary or backup video can play in the viewer's country; an unknown country shows everything. Fixtures, standings and match pages are unchanged.

#### Scenario: Primary blocked, no usable backup
- **WHEN** the viewer's country is excluded by the primary and there is no playable backup
- **THEN** the match does not appear in the Highlights list

### Requirement: Country-Aware Video Choice
The player SHALL never select a video blocked in the user's country and SHALL prefer an embeddable video among those allowed, falling back to opening YouTube.

#### Scenario: Primary blocked and backup allowed
- **WHEN** the primary video is blocked for the user's country and the backup is allowed
- **THEN** the backup is played

### Requirement: Alternate Videos Per Viewer Country
A match MAY carry alternate highlight videos beyond the primary and backup (`alt_videos`, each with `video_id`, `allowed`, `blocked`, `embeddable`). The player and the cards SHALL choose, among primary, backup and alternates in that order, the first video open in the viewer's country, preferring an embeddable one; a match is listed only when at least one of them is open there. An unknown country keeps everything.

#### Scenario: Only an alternate is open in the viewer's country
- **WHEN** the primary and backup are blocked in Japan and an alternate is allowed in Japan
- **THEN** the card and the player use that alternate

#### Scenario: Every video blocked
- **WHEN** primary, backup and every alternate are blocked in the viewer's country
- **THEN** the match does not appear in the Highlights list
