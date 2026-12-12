# FootballClips Living Design System

Single Source of Truth for **Obsidian Volt (Dark)** and **Daylight Athletic (Light)** visual aesthetics across Android/Compose Multiplatform and Next.js Web.

## 1. Design Tokens (W3C DTCG)
- Authoritative token file: [`design-tokens/theme.tokens.json`](../design-tokens/theme.tokens.json)
- Generated targets (`cd design-tokens && npm run build`):
  - Android / Compose: `composeApp/src/commonMain/kotlin/com/dirzaaulia/footballclips/ui/theme/DesignTokens.kt`
  - Next.js / Tailwind v4: `web/src/styles/design-tokens.css` (imported in `web/src/app/globals.css`)

### Core Palette
| Token | Dark (Obsidian Volt) | Light (Daylight Athletic) | Usage |
| :--- | :--- | :--- | :--- |
| Canvas | `#0A0A0C` | `#F4F6F9` | Screen background |
| Surface Tier 1 | `#121316` | `#FFFFFF` | Cards, sheets, top bar |
| Surface Tier 2 | `#1A1C22` | `#E8ECF2` | Chips, pills, inner wells |
| Primary Accent | `#DFFF00` (Volt Lime) | `#4A6900` (Volt Olive) | Primary CTAs, active rings |
| Tactical Cyan | `#38BDF8` | `#0284C7` | Telemetry / analytics accents |
| Match Pulse Red | `#FF2E4D` | `#FF2E4D` | Live pulse & reset action |

## 2. Visual Contracts (Non-Negotiable Invariants)
1. **TopAppBar vs Floating Filter FAB**: Never duplicate a Filter icon inside `HomeScreenTopBar` when the screen already provides a floating Filter FAB (`HomeScreenFloatingActions`).
2. **Filter BottomSheet CTA**: The primary apply button in `FilterComponents.kt` MUST display plain **`Show Results`** without dynamic selection counts.
3. **Active Multi-League Filter Strip (`ActiveMultiLeagueFilterBar`)**:
   - Replaces `BigLeaguesQuickFilterBar` / `HomeGridFilterBar` when `selectedLeagues.size > 1` or `searchQuery.isNotBlank()` — NEVER stack both bars.
   - Single slim floating status pill (`RoundedCornerShape(999.dp)`, `heightIn(min = 40.dp)`, zero logo clutter, zero removable chip badges, zero `"N matching highlights"` counts):
     - Left: `8.dp` accent dot (`VoltLime` dark / `primary` light) + single-line ellipsized label (`12.sp`, `FontWeight.SemiBold`):
       - Both: `Filtered (3 leagues - Query : Chelsea)` / `Filtered (1 league - Query : Chelsea)`
       - Leagues only: `Filtered (3 leagues)`
       - Search only: `Filtered (Query : Chelsea)`
     - Tapping the summary body reopens the Filter BottomSheet (`onEditFilter`).
     - Right: compact **`Reset`** action button (`12.sp`, `FontWeight.Bold`, `onClearAll`).
4. **Upcoming Fixture Cards (`StandardMatchCard`)**: Display kickoff date/time once in the center (`formattedLocalKickoff`); NEVER repeat `dateOnly` in the card footer for scheduled/live matches.
5. **Club Crest Badges (`GlassLogoBadge`)**: Render frosted crest badges for valid URLs and automatically show a clean monogram shield fallback when `crest_url` is empty or fails to load — NEVER render an empty blank box.

## 3. Context-Aware Real Preview Workflow (Zero Stitch)
1. **Match the Target Platform**:
   - **Android / CMP**: Always preview with **real compiled Android UI renders** — Roborazzi compiled Compose PNG snapshots (`verifyRoborazziAndroidHostTest` / `recordRoborazziAndroidHostTest`, embedded inline via base64) and/or Android Compose Preview sidecar `@Preview`. Never use HTML mockups to represent Android UI.
   - **Next.js Web**: Use real Next.js / Tailwind renders or Playwright Chromium captures.
2. **Copy Discipline**: Apply the Zero Technical Jargon invariant (`AGENTS.md` §1 & §9) on every real screen and preview.
3. **Post-Code Visual Regression**:
   - Android / CMP: Roborazzi JVM snapshots (`./gradlew :composeApp:verifyRoborazziAndroidHostTest`) + Compose Preview Sidecar.
   - Next.js Web: Playwright Desktop & Mobile + Axe Accessibility (`npx playwright test`).
