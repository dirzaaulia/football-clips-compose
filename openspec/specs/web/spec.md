# Next.js Web OTT Specification (`web/`)

## Purpose
Defines Next.js 16 static export (`web/out/`), PostgREST data contracts, Obsidian/Volt OTT UI, TV Broadcast Live Ticker, and SEO invariants.

## Requirements

### Requirement: Static Export & Dynamic Competition Routing
- `npm run build` MUST compile all static/SSG routes (`next export`) with 0 TypeScript or build errors.
- Competitions across Home, Fixtures, Standings, Filters, and Competition Drawer MUST load dynamically from PostgREST `competitions` (`is_active = true`), with fallback metadata in `web/src/lib/competitions.ts` and `web/src/hooks/useCatalogHighlights.ts`.

### Requirement: TV Broadcast Horizontal Marquee Live Ticker
- `LiveScoreTicker.tsx` + `TickerMarqueeRow.tsx` MUST glide horizontally continuously via CSS `@keyframes marquee-glide` (`.animate-marquee`) defined in `web/src/app/globals.css`.
- Tracks MUST tile small match lists (`< 8` items) for gapless looping on 4K displays and pause synchronously on container hover (`group-hover:[animation-play-state:paused]`).

### Requirement: UI & Loading Invariants
- Zero raw Unicode emojis in UI; vector icons (`lucide-react`) only.
- Zero circular spinners (`animate-spin` loading borders); 1:1 structural shimmer skeletons (`.shimmer-effect`) only.
- Shorts feed MUST query `published_at DESC, hype_score DESC`.

### Requirement: pSEO, Consent Mode v2, Obsidian Tactical Pitch & Bundle Budgets (Phase 5)
- **pSEO & Edge Metadata**: Programmatic SEO routes emit structured JSON-LD; `cloudflare/seo-meta-worker` streams OpenGraph tags and `11`-char validated YouTube `hqdefault.jpg` thumbnails at edge (`cacheTtl: 180`), failing open on timeout (`3500ms`).
- **Consent Mode v2**: Default consent states MUST start `denied` prior to explicit user grant.
- **FotMob/Sofascore Canvas Parity**: Web Match Center MUST render Obsidian dark turf 2D pitch, dashed Zone 14 danger corridor, and dual-team momentum charts with zero heavy charting bloat (`echarts` forbidden in static output). Spatial overlays (`Shots xG`, `Heatmap`, `Passes`, `Control`) MUST be hidden whenever upstream ESPN feeds lack real `(x, y)` coordinates, falling back cleanly to Formation Pitch + Boxscore Tactical Summary with zero fabricated coordinates.
- **Region & Broadcasters**: Web MUST resolve user country via `GET /v1/geo` (`CF-IPCountry`, never defaulting to `'US'` or `'ID'`), filter/failover region-blocked highlights, and place Official Broadcasters prominently in the Match Center sidebar (top on desktop, compact strip below scoreboard on mobile) showing only verified local rights holders.
- **Performance Budgets**: `npm run budget` (`web/scripts/check-bundle-budget.mjs`) MUST enforce initial JS `<= 900KB`, max initial chunk `<= 260KB`, total JS `<= 3100KB`, CSS `<= 240KB`, and homepage HTML `<= 200KB`.

### Requirement: SEO Indexing & AdSense Eligibility
- **Self-Canonical Rule**: Root `layout.tsx` MUST NOT declare a hardcoded homepage `alternates.canonical`. Every indexable route (`/`, `/fixtures`, `/standings`, `/tools`, `/articles`, `/articles/[slug]`, `/author/dirza-aulia`, `/about`, `/editorial-standards`, `/contact`, `/privacy`, `/terms`, `/dmca`) MUST resolve to its own canonical URL on `SITE_URL` (`https://fc.dirzaaulia.com`).
- **Utility & Scaled Hub `noindex` Guard**: Utility routes (`/settings`, `/match`, `/info`, `/shorts`, `/store`, `/telemetry`), templated `/club/[slug]` & `/league/[code]` hubs, and thin `/match/[id]` pages without substantive unique content MUST emit `robots: { index: false, follow: true }` and MUST NOT appear in `sitemap.xml`.
- **AdSense Script Gate**: `AdSenseScript` MUST only load on approved content routes (`/`, `/articles`, `/articles/*`, `/fixtures`, `/standings`, `/tools`, and eligible `/match/[id]`) when consent is granted, `!isPro`, and no `noindex` robots tag is present.

### Requirement: Card Thumbnail Matches the Played Video
Highlight card thumbnails SHALL show the video the player will start with: the primary highlight unless it is blocked in the user's country or not embeddable and the backup can play. Web uses `resolveCardVideoId` (`web/src/lib/playback-video.ts`) on top of `resolveRegionVideoId`, with feed queries selecting the backup id and region info.

#### Scenario: Primary not embeddable, backup playable
- **WHEN** the primary video is not embeddable and a playable backup exists
- **THEN** the card thumbnail uses the backup video id


### Requirement: Compact Pickers and Clean Standings Rows
- The Analysis Hub match switcher is a single picker (`AnalysisMatchBar` with previous/next and a grouped list) instead of one pill per match; its event filter is a fixed segmented control. No horizontal scrolling filter rows.
- Standings rows show only the club name; zone colour is conveyed by the left border and position badge, and the legend uses short labels without rank ranges.
- Short cards show likes only when `like_count > 0` and `stats_updated_at` is under 24 hours old (`hasFreshLikes`).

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
