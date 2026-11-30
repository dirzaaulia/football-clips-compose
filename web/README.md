# ⚽ Football Highlights & Clips Web Portal

The official web platform for **Football Highlights & Clips**, built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS**, deployed globally via **Firebase Hosting** at [fc.dirzaaulia.com](https://fc.dirzaaulia.com).

---

## ✨ Features & Architecture

- **Next.js 16 App Router & Turbopack**: High-performance rendering with Static Site Generation (SSG) and Incremental Static Regeneration (ISR).
- **Match Explorer & Live Scores**: Real-time scoreboards, match statuses (`LIVE`, `FINISHED`, `SCHEDULED`), centered scorelines, league filters, and team crests.
- **TV Broadcast Marquee Live Ticker**: Smooth, seamless marquee auto-scrolling news ticker for live matches (`LiveScoreTicker.tsx`) with hover-pause and frosted `GlassLogoBadge` badges.
- **Collapsible Accordion Competition Groups**: Smooth collapsible/expandable accordions for highlights by league with animated chevron indicators, allowing rapid scanning.
- **Sticky Filter Bar & Streamlined Navigation**: Sticky competition filter bar (`CompetitionFilterBar.tsx`), single clear "See all" entry point per league header, and synchronized collapsible navigation rail dock (Season Selector, My Clubs, Spoiler-Free mode, and Go Premium).
- **Spoiler-Free Mode Sanitization**: Automatically strips goal counts and score spoilers from excitement tags and match cards when active.
- **Universal Frosted Glass Logos**: Every league emblem and team crest across all components is standardized with frosted `GlassLogoBadge` for maximum contrast and legibility.
- **Historical Season Archive (2025/26 & 2026/27)**: Cross-page synchronized season selector (`useSeason` hook) allowing instant exploration of current fixtures and over 3,420+ historical archive matches.
- **Match Details & Tactical Debrief**: Dedicated match pages (`/match/[id]`) with responsive official highlight video player, ESPN authentic boxscore statistics (possession, shots, passes, corners, tackles, fouls), formations, upcoming match previews, and full-time summaries.
- **Multi-Source Journalistic Feed**: Curated football news articles streamed from accredited sports journalism providers (BBC Sport, The Guardian) with real-time editorial feeds.
- **Modern Glassmorphic UI**: Custom interactive dropdown components (`CustomDropdown.tsx`), drawer side sheets, and zero-clipping typography.
- **Web Push Notifications (FCM)**:
  - Background Service Worker (`public/firebase-messaging-sw.js`) handling real-time goal alerts, kickoff reminders, and highlight releases.
  - Subscribes to zero-cost FCM topics (`club_{club_id}`) in sync with user favorites.
- **Contextual "My Clubs" Opt-In**:
  - Material-inspired educational opt-in modal (`NotificationOptInModal.tsx`).
  - Adheres to best practices: No cold-start permission popups; prompt triggers naturally only when a user stars a club.
- **Google AdSense Monetization**: Clean, policy-compliant display ad integration.
- **SEO & Articles Knowledge Hub**: Editorial articles (`/articles`), tournament insights, and official policy pages (`/privacy`, `/terms`, `/contact`).
- **Telemetry Integration**: Dedicated Next.js Telemetry & Observability dashboard at `/telemetry` backed by authenticated Go API Gateway endpoints.

---

## 📁 Directory Structure

```
web/
├── public/
│   ├── firebase-messaging-sw.js # FCM Background Web Push Service Worker
│   ├── ads.txt                  # Authorized Digital Sellers configuration
│   └── robots.txt               # Search engine crawler directives
├── src/
│   ├── app/                     # Next.js App Router pages
│   │   ├── page.tsx             # Home: Highlights & Today's Matches
│   │   ├── fixtures/            # Fixtures & Schedule calendar
│   │   ├── standings/           # League tables & standings
│   │   ├── match/[id]/          # Deep-linked match details & video player
│   │   ├── articles/            # SEO football articles & news
│   │   ├── privacy/             # Privacy Policy page
│   │   ├── terms/               # Terms of Service page
│   │   └── contact/             # Contact page
│   ├── components/              # Modular React 19 UI components
│   │   ├── ads/                 # Google AdSense wrappers
│   │   ├── clubs/               # My Clubs drawer & NotificationOptInModal
│   │   ├── fixtures/            # Match cards, scoreboards, and league pills
│   │   └── layout/              # Navbar, footer, and navigation sheets
│   ├── lib/                     # Utilities & API clients
│   │   ├── firebase/            # Firebase client & FCM messaging setup
│   │   ├── database.ts          # Read-only PostgreSQL 16 PostgREST client
│   │   └── api-gateway.ts       # Go API Gateway client (auth, follows, analytics)
│   └── types/                   # TypeScript interfaces (Match, Highlight, Club)
├── next.config.ts               # Next.js configuration (static export)
└── package.json                 # Dependencies & scripts
```

---

## 🛠️ Environment Configuration

Create a `.env.local` file in the `web/` directory with the following variables:

```env
NEXT_PUBLIC_SITE_URL=https://fc.dirzaaulia.com
NEXT_PUBLIC_DATABASE_URL=https://edge.fc.dirzaaulia.com
NEXT_PUBLIC_API_GATEWAY_URL=https://api.fc.dirzaaulia.com
NEXT_PUBLIC_FIREBASE_API_KEY=your-firebase-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=highlightdata.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=highlightdata
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-app-id
NEXT_PUBLIC_ADSENSE_CLIENT_ID=ca-pub-xxxxxxxxxxxxxxxx
```

---

## 🚀 Development & Build

```bash
# Install dependencies
npm install

# Run local development server with Turbopack
npm run dev

# Run TypeScript check & production static export
npm run build
```

---

## 🚢 Deployment to Firebase Hosting

The production build outputs static assets to `web/out`. Deployments are managed via the root deployment utility:

```bash
# From repository root
python scripts/deploy_web.py
```

This builds Next.js, bundles the Kotlin/Wasm Telemetry dashboard into `/telemetry`, and deploys both to Firebase Hosting (`footballclips` and `footballclips-telemetry` targets).
