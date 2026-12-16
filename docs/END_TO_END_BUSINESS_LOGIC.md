# FootballClips End-to-End Business Logic, Rules & Audit Reference

> **Canonical Reference (`main` / `$0` Cost-Tier Architecture)**: Dokumen ini merangkum seluruh aturan bisnis, threshold numerik, state machine, formula scoring, monetisasi, privasi, dan temuan audit dari **Backend Go (`core-go/`) + Oracle VM (`oracle/`) + Web OTT (`web/`) + Cloudflare Worker (`cloudflare/`) + Android KMP (`composeApp/`, `androidApp/`)**.

---

## 1. Arsitektur Topologi `$0` & Security Boundaries

| Komponen | Teknologi & Lokasi | Batasan Akses & Tugas |
| :--- | :--- | :--- |
| **Edge & DNS** | Cloudflare Free + `cloudflare/seo-meta-worker` | Cache edge `cacheTtl: 180` pada `/match/*`, OpenGraph streaming via `HTMLRewriter` (`4500ms` origin timeout, `3500ms` DB timeout, validasi 11-char ID YouTube -> `hqdefault.jpg` fallback `/app_icon.png`). |
| **Reverse Proxy** | Caddy 2.9 (`oracle/Caddyfile`) | Auto TLS, HSTS/CORS strict allowlist, `/v1/*`, `/websub`, `/livez`, `/readyz`, `/health` -> `fc-daemon:8094`. `/rest/v1/*` & root -> `postgrest:3000` dengan **strip `Authorization` & `apikey`** (`header_up -Authorization`, `header_up -apikey`). Surface admin (`control.fc.dirzaaulia.com`, `files.fc.dirzaaulia.com`) hanya di internal tunnel `:8080`. |
| **Connection Pool & DB** | PostgreSQL 16 (`oracle/docker-compose.yml`, image pinned by digest), direct connections from PostgREST and the daemon (no pooler) | `scram-sha-256`; the daemon uses a `pgxpool` with explicit timeouts. |
| **Least-Privilege Roles** | `web_anon` (read-only) vs `fc_operations` (worker) | `web_anon` hanya `SELECT` pada tabel katalog publik (`matches`, `competitions`, `supported_clubs`, `standings`, `football_shorts`, `editorial_articles` `published`, `affiliate_merchandise` `is_active`, `broadcasters` `active`, `match_fan_polls`, `match_motm_votes`) dan RPC `get_catalog_highlights_grouped`. `REVOKE TRUNCATE ON public.matches` untuk `fc_operations`. |
| **Archive Immutability** | Trigger `protect_archive_matches` | Memblokir `UPDATE` & `DELETE` pada baris `matches` dengan `season < 2026`. |
| **Backup & DR** | `oracle/backup_postgres.sh`, `verify_backup_restore.sh`, `sync_backblaze.sh` | Cron timer `03:00 UTC` (`Persistent=true`): dump globals + DB (`--no-owner`), `gzip -t`, `.sha256`, opsional enkripsi `age`, replikasi offsite Cloudflare R2 & Backblaze B2, retensi lokal `14` hari, uji restore otomatis ke container `postgres:16.8-alpine` (`matches >= 1`, `pg_policies >= 1`, dan `SET ROLE web_anon`). |

---

## 2. Backend Core-Go: Ingestion, Failover, Scoring & Shorts

### 2.1 Score Sync, Adaptive Scheduling, Auto-Finish & Failover
- **Shadow Mode**: `SHADOW_MODE` default `true` kecuali diisi `"false"`.
- **Adaptive Sync (`core-go/internal/daemon/cycles_sync.go`)**: Timeout `45s`, scan window `yesterday..today`:
  - Full competition sweep (`38` kompetisi fallback / DB aktif): setiap `>= 2 jam` (`7200s`). Di luar itu menyaring `GetMatchesForSync(now-4h, now+45m)`.
  - Interval tunggu berikutnya: `60s` jika ada `IN_PLAY|PAUSED` di window `[now-4h, now+2h]`; `clamp(wait, 60s, 30m)` jika kickoff terdekat `<= 45m`; `wait` jika `< 2h`; `2h` jika idle.
- **Background Tickers (`server.go`)**:
  - Upcoming `+14d` (`24h`), Highlight Discovery (`2m`, max `15` match/siklus dari `200` kandidat), Shorts (`30m`, batch `80` klub), Standings + telemetry prune (`6h`), Editorial (`12h`), Report -> Discord (`30s`), FCM prune `30d` + sync (`24h`), Dead Video Healer (`24h`), Official Channel Whitelist Refresh (`15m`), WebSub lease renewal (`72h`, `lease=5d`, max `150` klub + liga/broadcaster).
  - Systemd Watchdog heartbeat setiap `25s` (`WatchdogSec=60s`, `MemoryMax=1G`, `CPUQuota=150%`).
- **Regression Guard (2 Lapis)**:
  - Go (`sync_scores.go`) & SQL `ON CONFLICT` (`repository.go`): Jika status tersimpan `FINISHED`, menolak kemunduran ke `IN_PLAY|PAUSED|TIMED|SCHEDULED`; memblokir `TBD` team names & hanya mengizinkan mutasi pada `season >= 2026`.
- **Auto-Finish Stale Matches**: Match berstatus `TIMED|IN_PLAY|PAUSED|SCHEDULED` dengan `utc_date < NOW() - 3h` dan `season >= 2026` otomatis ditransisikan ke `FINISHED`.
- **ESPN 3-Layer Failover (`adapters/espn/`)**: Worker concurrency `2`, HTTP timeout `15s`:
  - Layer 1 & 2: `site.web.api.espn.com` -> `site.api.espn.com` (circuit breaker `5m` setelah `>= 2` gagal `403|429|>=500`; per-league backoff `3m` pada `429|503`).
  - Layer 3: `sports.core.api.espn.com` (`?limit=50`, fetch `$ref` event detail).
- **FCM Dispatch (`sync_scores.go`, `fcm_log.go`)**:
  - `kickoff`: berpindah ke live dengan `home + away == 0`.
  - `score`: live + perubahan skor.
  - `fulltime`: berpindah ke `FINISHED`.
  - Deduplikasi in-memory (`24h` TTL) & DB `fcm_dispatch_log` (`24h`).

### 2.2 Highlight Discovery, Quota, Cooldown, AI/Deterministic Scoring & Embeddable Rules
- **Eligibility Queue (`GetPendingHighlights`)**: `FINISHED`, `season >= 2026`, `utc_date >= NOW() - 30d`, bukan `terminal=true` / `OPTIMAL_LINKED`, memenuhi salah satu: belum ada video, atau `utc_date >= NOW() - 14d` & `sweep_count < 15` & tidak `target_market_exhausted` dengan kondisi geo deficit (`watchability < 99.9` / `allowed` / `blocked`) atau `tier == 0` (`<= 72h`).
- **Staged Cooldowns (`ShouldCheckYouTubeForMatch`)**: Belum pernah cek = langsung; `<6h` = `45m`; `6–24h` = `120m`; `24–72h` = `360m`; `3–14d` = `720m`; `14–30d` = `1440m`; `>30d` = `2880m`.
- **Exhaustion Cutoff**: `< 3.0d` tidak pernah terminal; `3–14d` terminal jika `sweep_count >= 15`; `>= 14d` terminal jika `sweep_count >= 6`.
- **Whitelist & Discovery Cascade**:
  - Hanya channel whitelist (`competitions`, `supported_clubs` = Tier 1; `broadcasters` = Tier 2). Tier 0 non-whitelist ditolak fail-closed.
  - Tahap 1: **RSS** (`180s` memory cache, `7d` cache 404/410, `5m` backoff 429/403 -> failover ke `playlistItems.list` `1` unit).
  - Tahap 2: **videos.list Enrichment** (batch `50`, `1` unit/call; menghitung `WatchabilityPct` terhadap `249` negara).
  - Tahap 3: **Short-circuit** (`hasQualityRSSHighlight`) — melewati Search API hanya jika RSS punya kedua tim, keyword positif, `IsEmbeddable == true`, durasi `45..2400s`, dan `0` blocked countries.
  - Tahap 4: **Search API Fallback** (`search.list`, `100` unit/call; kuota harian `60,000`, guard sisa `>= 100`, usia `<= 336h`), query Inggris lalu query multibahasa jika perlu.
- **Validation Gate (`IsValidHighlightCandidate`)**: Wajib `PublishedAt >= UTCDate + 30m`, durasi `0` atau `45..2400s`, bebas `#shorts`/pre-match/gaming spam, cocok **kedua** nama tim (`home && away`), dan mengandung keyword highlight (`hasHighlightSignal`).
- **Scoring & Embeddability (Soft Preference vs Hard Gate)**:
  - **Match Highlights = Soft Preference (`+25.0`)**:
    - Formula deterministik: `WatchabilityPct` (`0..100`) `+ 15.0` (target market 29 negara) `+ 25.0` (`IsEmbeddable`) `+ 20.0` (Tier 1) / `+ 10.0` (Tier 2) `+ 10.0` (durasi `90..900s`) `- 15.0` (`> 900s`) `- 50.0` (`best|build-up|preview`).
    - `filterPlayableEmbeds` (pada discovery dan `ResyncMatch`) melakukan probe `/embed/{id}` dan menurunkan yang gagal ke `IsEmbeddable = false` **tanpa membuang** highlight resmi 100% worldwide.
    - `IsOptimalHighlight`: `Tier == 1 && IsEmbeddable && Duration >= 180 && !HasBlockedCountries`.
    - `IsBetterHighlight`: upgrade jika belum ada video, `newWW >= 99 && currWW < 99`, selisih WW `>= +15%`, Tier upgrade, **Non-Embeddable -> Embeddable (`newWW >= currWW - 5.0`)**, atau durasi `>= 480s` vs `< 180s`.
  - **Backup Selector**: Mencari kandidat pelengkap jika `!HasBlockedCountries` gagal (`CountNewlyCoveredCountries > 0`, `CombinedWatchabilityPct > curr + 0.1`); jika kombinasi `>= 99.9% && tier == 1` -> `OPTIMAL_LINKED`.
  - **Resync & Dead-Video Healer**: `ResyncMatch` menolak `season < 2026`, menerapkan channel tiers resmi, mereset `RegionInfo` & memfilter `/embed/` playable; `dead_video_healer.go` harian mengecek video mati via `videos.list`.

- **Deep Uploads & Window Fallback**: Setelah RSS (15 video), discovery membaca `uploads` playlist channel resmi (`maxResults=50`, `1` unit) mulai dari kickoff. Bila tidak ada judul yang memuat nama tim, `windowFallback` mengambil maks `6` upload resmi yang terbit `kickoff+90m .. kickoff+48h`, menolak judul non-sepak bola (`IsNonFootballTitle`) dan skor yang bertentangan (`TitleScoreConflicts`), lalu tetap diverifikasi AI.
- **Pencocokan Nama Tim Satu Sumber**: `domain/teamnames.go` (`TeamMatchesTitle`) dipakai oleh `aigw` dan `youtube`; alias dasar dimuat dari `supported_clubs` saat boot (`loadClubAliases`) ditambah tabel ejaan lokal `teamnames_data.go`.
- **Pasangan Primary + Backup**: Hanya kolom `highlight_video_id` dan `backup_highlight_video_id` yang sampai ke player, jadi cakupan dihitung atas pasangan itu. Backup yang sudah ada diganti (`ReplaceMatchBackupHighlight`) bila kandidat resmi menaikkan cakupan pasangan `> 0.5` poin persentase.
- **Gerbang Tulis & Invarian (`domain/highlight_invariants.go`)**: Primary/backup hanya ditautkan jika lolos `CheckLinkedVideo` (channel whitelist, `published >= kickoff+30m`, durasi `45..2400s`, bukan non-sepak bola, nama tim cocok kecuali Tier 1). Penolakan dicatat `[GATE_REJECTED]` dan `[NOT_FOUND_REASON]` (`NO_CANDIDATES`, `REJECTED_AI`, `REJECTED_VALIDATION:<rule>`, `ERROR:<stage>`) di trace `WATERFALL_TRACE`.
- **Audit Harian (`[DAILY_AUDIT]`)**: Ticker 24 jam (jalan juga saat boot) memeriksa semua match musim aktif lewat `videos.list` (1 unit/50 video), menyimpan hasil di `worker_events`, memperbaiki otomatis pelanggaran (video dilepas agar dicari ulang, `highlight_videos` disinkronkan; matikan dengan `AUDIT_AUTOREPAIR=false`), dan mengirim alert Discord bila ada pelanggaran, cakupan tertaut `< 80%`, atau match yang belum pernah di-sweep.
- **Musim Aktif Dinamis**: `public.active_season()` (tabel `app_config`, key `active_season`) dibaca daemon saat boot dan oleh trigger `protect_archive_matches`; musim sebelum musim aktif immutable kecuali ada permintaan audit/perubahan eksplisit (`ARCHIVE_BACKFILL_ENABLED=true`, `--archive-audit`). Rollover 27/28 cukup mengubah satu baris config.
- **Verifikasi Berdated (`fc-verify-highlights`)**: Cek ulang semua video tertaut musim aktif dengan metadata YouTube live; hasil dan tanggal run terakhir ada di `docs/HIGHLIGHT_VERIFICATION.md` (exit 1 bila ada pelanggaran).
- **Audit Whitelist (`fc-audit-channels`)**: Tool read-only (< 600 unit) yang mengecek semua channel whitelist (liga, backup, klub, broadcaster): channel mati, handle/judul tidak cocok, channel bersama, upload basi, dan sampel embeddable/cakupan negara. Koreksi data lewat migrasi bertanggal (`00021`).

### 2.3 Shorts Hard Gate, Editorial & Standings
- **Shorts (`ingest_shorts.go`, `shorts_embeddability.go`, `shorts_scoring.go`)**:
  - Filter `isCommercialSpam` + `HEAD /shorts/{id}` (`200 OK`).
  - **Hard Gate**: Wajib `IsEmbeddable == true`, `WatchabilityPct >= 50.0%`, `DurationSeconds <= 180`, dan lolos `IsEmbedPagePlayable` (`oEmbed` fallback butuh `hype >= 60`).
  - **Hype Score (`0..100`, min `60`, Featured `>= 85`)**: Base `40` + Club Tier 1 (`+18`) + Action (`+15`/`+10`) + Velocity (`<= +22` + ratio like `+6`/`+3`) + Freshness (`+15`/`+10`/`+5`).
  - **Pruning**: Hapus `> 30` hari; batasi kapasitas max `3000` (hapus dari non-featured, skor terendah, terlama).
- **Editorial (`generate_article.go`)**: Cooldown `84h`, top `8` match (`CL, PL, PD, SA, BL1, FL1, UNL`), min `3` tactical takeaways, min `800` kata.
- **Standings (`sync_standings.go`)**: Active season `max(year, 2026)`; form `5` match terakhir per tim.

---

## 3. Tactical Analytics Engine (`fc-spatial-logit-v1`)
- **Cache (`get_match_tactics.go`)**: In-memory max `256` entri (`30s` live, `5m` pre-match, `24h` finished); ESPN summary timeout `8s` + max `4` halaman plays (`limit=500`).
- **Model xG (`tactics_xg.go`)**: Penalti `0.79`. Lapangan dinormalisasi `[0..100]` (`105m x 68m`), `logit = -1.55 - 0.128*dist + 1.42*angle` (`-0.38` header, `+0.65` big chance, `+0.25` fast break, `-0.15` corner), clamp `[0.01, 0.96]`. Fallback boxscore: `SoT*0.15 + (Shots-SoT)*0.045`.
- **Data Tiers**: `TIER_1_SPATIAL` (`heatmap >= 15 || shots >= 3`), `TIER_2_BOXSCORE` (`stats >= 2`), `TIER_3_BASIC`.
- **Zone 14 & Pass Network**: Grid `6x3` (`>= 10` koordinat), Zone 14 `(4,1)` / `(1,1)`. Pass network menghubungkan consecutive same-side plays (`seqDiff <= 3`), max `11` node, `22` link (`count >= 2`, `available` jika `nodes >= 3 && links >= 1`).
- **Ratings**: Base `6.3 + 1.1*G + 0.65*A + 0.9*xG + 0.08*Shots + 0.008*Passes + 0.15*Tackles - 0.35*YC - 1.4*RC`, clamp `[4.5, 10.0]`.

---

## 4. API Gateway, Billing, Privasi, AdBlocker Fallback & Affiliate

- **Rate Limits (`ratelimit.go`, `server.go`)**: Per-IP `120/m` global; `/v1/reports` `15/m`; `/v1/follows` `30/m`; `/v1/auth/google` & `/v1/admin/*` `15/m`; `/v1/matches/*/poll` & `/motm` `10/m` (+ max `2` distinct `device_id` per IP/match); `/v1/matches/*/tactics`, `/v1/analytics/events`, `/v1/crashes` `30/m`.
- **Auth (`auth_google.go`)**: Google OIDC RS256 JWKS -> `24h` HS256 Session JWT (wajib `iss`, `aud`, `sub`, `exp > now`). Admin via `AdminToken` constant-time atau Cloudflare Access JWKS.
- **Unified RevenueCat Billing + Tip Jar (`webhook_revenuecat.go`, `PurchasesGateway.android.kt`, `BillingManager.android.kt`, `PaywallBottomSheet.android.kt`)**:
  - **Pro Paywall**: Membaca `offerings.current` (fallback `offerings.all["remove_ads"]`).
  - **Tip Jar (`tip_jar`)**: Membaca `offerings.all["tip_jar"]`, diurutkan termurah -> termahal (`tip_coffee`, `tip_matchday`, `tip_champion`), menggunakan 1 pintu `AndroidBillingManager.purchaseTipPackage` -> pesan `"Thank you for supporting independent FootballClips development!"`, `isPremium` tetap `false`. Di `InfoHeroAndSupport.kt` Android, link eksternal `ko-fi.com` / `saweria.co` dihapus demi kepatuhan Play Payments Policy (hanya tersedia di Web `InfoKnowledgeCards.tsx`).
  - **Webhook Guard**: Event `NON_RENEWING_PURCHASE` di `webhook_revenuecat.go` HANYA mengaktifkan `profiles.is_premium = true` jika `entitlement_ids` berisi `"remove_ads"`.
- **Privasi & Consent**:
  - **Android UMP (`ConsentController.android.kt`, `MainActivity.kt`)**: Default Firebase Analytics & Crashlytics `false` di Manifest; `AdMobInitializer` hanya aktif setelah consent; toggle `Ad Privacy Settings` tersedia di Settings untuk EEA/UK; revocation langsung membersihkan AdMob cache dan menonaktifkan analytics/crash/telemetry.
  - **Web Consent Mode v2 (`layout.tsx`, `consent.ts`, `CookieConsentBanner.tsx`)**: Default `'denied'` hingga user klik `Accept All`; `AdSenseScript` & `analytics.ts` tidak menembak jika `!hasConsent` atau `isPro`.
- **AdMob, Private-DNS AdBlocker Fallback & Auto-Pilot Affiliate (`AdBlockerDetector.android.kt`, `BannerAdItem.kt`, `affiliate_handler.go`, `affiliate_feed.go`)**:
  - Cooldown AdMob: Interstitial `3m`, Retry error `60s`, Native cache `1h` (`MAX_CACHE_SIZE=2`), AppOpen exp `4h` / cooldown `10m`. MediaView min `120x120dp` (`FIT_CENTER`).
  - Deteksi AdBlocker (`AdBlockerDetector`): Cek 8 Private DNS adblock hosts (`adguard`, `nextdns`, `controld`, `mullvad`, `rethink`, `cleanbrowsing`, `blokada`, `pihole`), atau `privateDnsActive && fail >= 1`, atau `fail >= 2` (reset otomatis setelah `5m` tanpa gagal agar tidak trap permanen).
  - Fallback merender `FirstPartyFallbackAdCard` via `AffiliateOfferRepository` (`GET /v1/affiliate/offer` & batch `GET /v1/affiliate/feed`, TTL PostgreSQL `affiliate_link_cache` **7 hari**, resolusi: kurasi DB -> SEA Involve Asia Shopee -> Amazon Regional tag `drzfc-20` -> `house_pro`).

---

## 5. Free vs Pro Limits, Adaptive Android, Glance & Web OTT

- **Free Club Follow Limit (`3` Slot)**: Free max `3` klub (`X / 3 Free Club Slots`), Pro `Unlimited`, user lama `> 3` tetap diizinkan hapus (`Grandfathered`). Diterapkan di Android (`MyClubsBottomSheet.kt`, `HomeViewModelState.kt`, `FixturesViewModel.kt`) dan Web (`useMyClubs.ts`, `MyClubsModal.tsx`).
- **Core 2D Pitch (Gratis) vs Pro Tactical Lab (Pro Lifetime)**:
  - Gratis (Android): `SHOTS` + Goalmouth HUD, `REPLAY`, Statistics + Momentum Scrubber, Lineups + Rating Pills.
  - Pro Lifetime (Android): `HEATMAP` (Gaussian + MOTM Duel), `PASSES` (Top 3 Pass Combos + Node HUD), `CONTROL` (3-Lane & Zone 14), `PitchProLabDepthStrip` (xG Race & Field Tilt), dan Coach Dossier (`aiTacticalBrief`).
- **Adaptive Breakpoints (Android 17)**: `Compact <600`, `Medium 600–839`, `Expanded 840–1199`, `Large 1200–1599`, `ExtraLarge >=1600` (`widthIn(max=1520.dp)`). Left Nav Rail pada `>=600dp` atau Landscape (`height <480 && width >=480`); Bottom Floating Pill di portrait/cover kecil.
- **Glance Live Scores Widget**: `WorkManager` `15m` (`NetworkType.CONNECTED`) + FCM refresh, menampilkan `3` row (`height < 160dp`) atau `5` row.
- **Web pSEO**: `/league/[code]` (`38`), `/club/[slug]` (`34`), `/match/[id]` (`250` static + `/match` client fallback), `/articles/[slug]` (`200`), sitemap `~534` URL, bundle budget enforced (`<= 260KB` max initial chunk, `<= 900KB` initial JS, `<= 3100KB` total JS, zero `echarts`).

---

## 6. Matriks Audit Temuan & Prioritas Backlog

### Sudah Diperbaiki pada Iterasi Audit Ini (`main`)
- **[P0 Fixed]** `00006_affiliate_cache_rls_policy.sql`: Menambahkan policy `ops_all_affiliate_link_cache` untuk role `fc_operations`.
- **[P0 Fixed]** `backup_postgres.sh` & `verify_backup_restore.sh`: Menghapus `--no-privileges` dari `pg_dump` dan memverifikasi `SET ROLE web_anon` saat uji restore.
- **[P1 Fixed]** `resync_highlight.go` & `highlight_reports.go`: Memasang `applyChannelTiers` + reset `RegionInfo` saat `ResyncMatch`, serta memindai `backup_*` di `GetMatchByID`.
- **[P1 Fixed]** `auth_google.go`: Menolak `verifySessionJWT` jika `iss` atau `aud` kosong.
- **[P1 Fixed]** `BuildUtils.android.kt` & `AdBlockerDetector.android.kt` & `InfoScreen.kt`: Menyamakan track `"prod"`, menambahkan `5m` TTL recovery pada failure count AdBlocker, dan menampilkan `SnackbarHost` Tip Jar di `InfoScreen`.
- **[P1 Fixed]** `MyClubsModal.tsx` & `waterfallTraceHelper.ts`: Menghubungkan `useProStatus()` (`isPro`) + indikator `X/3` + error banner di Web `MyClubsModal`, serta memperbaiki `isAccepted` pada Telemetry Waterfall agar tidak menandai semua kandidat saat `LINKED`.

### Backlog Audit Berikutnya (P1–P2 Non-Blocking)
| Prioritas | Komponen | Temuan / Peluang Improvement |
| :--- | :--- | :--- |
| **P1** | **Web Store & Affiliates** | `MyClubsStoreShelf.tsx`, `ClubFollowListItem.tsx`, & `/store` masih memakai `buildClubGearUrl()` Amazon langsung (belum lewat `/v1/affiliate/feed` / Involve Asia SEA), dan `affiliate/broadcasters.ts` hanya mencakup 5 negara (vs 198 di `broadcast_directory.json`). |
| **P1** | **Android Club Onboarding & Standings** | `OnboardingScreen` `setFavoriteClubs` belum membatasi `3` klub saat onboarding user baru; `StandingsTopBar` tombol My Clubs belum memiliki sheet host; `FCM`/`InAppGoalBanner`/`GlanceWidget` belum menghormati `isSpoilerFreeMode`. |
| **P1** | **Backend Quota & Healer** | `dead_video_healer.go` belum mencatat pemakaian kuota ke `quota_usage_daily` & `ClearDeadMatchVideos` belum mengosongkan JSONB `highlight_videos`; `AutoFinishStaleMatches` belum mengecek `FetchMatchSummary` sebelum flip `FINISHED`. |
| **P1** | **RevenueCat Transfer & Auth** | `webhook_revenuecat.go` pada event `TRANSFER` belum mencabut `is_premium` akun asal (`TransferredFrom`); `ProfilesRepositoryImpl.updatePremiumStatus` Android belum ada endpoint/delay sinkronisasi sebelum `refreshProfile()`. |
| **P2** | **Android Landscape & A11y** | `PaywallBottomSheet` & `VideoPlayerSheet` memakai `shouldUseSideSheet` tanpa cek `!isLandscape` (`844x390`); beberapa chip kecil di `PitchRadarControls`, `WebNavigationRail`, & `StandingsTopBar` perlu `minimumInteractiveComponentSize()` (`48.dp`). |
| **P2** | **Tactics & Web Pitch Polish** | `tactics_xg.go` own-half shot angle sebaiknya berbasis `Side`; `plays_parser_helpers.go` tidak mengatribusikan neutral play ke `"home"`; Web `WebPitchRadar.tsx` perbaiki dependency `useEffect` interval & `computeAttackMomentum` (`p.side` vs `period`). |
| **P2** | **Web Parity & Infinite Scroll** | Putuskan strategi apakah Pro Tactical Lab di Web (`WebPitchRadar`) ikut di-gate Pro seperti Android, samakan gating toggle Merchandise (`useProStatus`), dan aktifkan pagination beyond-20 untuk `ALL`/`INTL` di `useCatalogHighlights.ts`. |
