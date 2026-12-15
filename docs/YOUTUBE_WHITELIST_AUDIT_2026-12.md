# YouTube whitelist audit (dry-run), 2026-12-15

Scope: `fc-audit-availability --phase official-audit --season 2026 --dry-run` on the Oracle VM (no writes).
Whitelist loaded: 471 official channels (competitions + supported_clubs + active broadcasters).
Result: 1704 linked videos checked, **340 flagged** (302 primary, 38 backup) across 97 channels.

## Structural completeness (PostgREST, read-only)
- 38/38 active competitions have a primary `youtube_channel_id` and at least one active broadcaster.
- 614/614 active clubs have a `youtube_channel_id`; 64/64 active broadcasters have a `channel_id`.
- Many clubs share one league/federation channel (e.g. 21 Argentine clubs, 14 Brazilian clubs, 17 Portuguese clubs), so per-club highlights can be missing.

## Flagged channels, grouped
Counts are flagged videos. Nothing below has been purged yet.

### 1. Clearly unofficial (safe to purge after the pipeline fix is deployed)
Sponitor 35 (+1 "90 Minute Insider"), SPORT HD 39, Best Most Last 17, Dollar VFX 9, JTM10 7, DMD Sports TV 7,
GTA 6 gangs 5, CHEFON FF 5, Cric7 Cool 3, ShadeSide 3, UPires Futebol 3, HIGHLIGHTS 2, FUTBOL AKLI 2, AXF 2,
Global Radio Jakarta 2, Cook Islands fanclub 2, Elieze 2, FIBA Basketball 2, New Zealand Cricket 1, Footballia 1,
The Football Terrace 1, AlfonsoR10 1, Football mad 1, Urish Football 1, The Football Daily 1, Football Xtra 1,
Pr Football 1, ZACK 1, Minuto Europa 2.0 1, Dunia Abroad 1, Monomax Sports 1, Derby Football 1, Sportalystics 1,
Meu Timao 1, Canal do Dinamico 1, Imansport 1, FUTBOL TIME 1, Quickclip 1, Extra Time Football 1, Soccer Seven 1,
Perjalanan Timnas 1, DMX Football 1, Flamengo em chamas React 1, Ronnie Moss WHUFC 1, 10 Football 1, Deandra Laib 1,
Football Pragmatico 1, Osmar Santos Gols Historicos 1, Pasion Por La Roja 2, aPE Peru 1, one video with no channel id.

### 2. Official club or federation channels missing from the whitelist (add, do not purge)
Title matches a team in the match. Verify each `channel_id` with YouTube `channels.list` before inserting:
Fluminense FC 4, Al Nassr 2, Al Ettifaq 2, Al Hazem 1, ADO Den Haag 2, FC Groningen 2, Go Ahead Eagles 2, PEC Zwolle 2,
SC Cambuur 1, FC Nordsjaelland 1, STVV 1, Athletico Paranaense 1, Deportivo Alaves 1, Xerez Deportivo 1, CD Castellon 1,
HSV 1, Barnsley FC 1, Newport County 1, Grimsby Town 1, Milton Keynes Dons 1, Bradford City 1, Persita 1,
Red Bull Bragantino (Massa Bruta TV, confirm it is the club channel) 1.
Competition and federation channels: Real Federacion Espanola de Futbol 60 (all Copa del Rey), EFL 2,
Saudi Pro League 1, FAI TV 2, Malta FA 1, Russia national team 1.

### 3. Broadcasters: rights must be confirmed by the owner before adding
beIN SPORTS NZ 4 (FA Cup), beIN SPORTS Australia 1, beIN SPORTS Indonesia 1, ge tv 2, Fanatiz 11, Bandsports 2,
Esporte na Band 2, UOL Esporte 14, R7 Esportes 2, Metropoles Esportes 5, Indosiar 1.
Brazil (BRA) is the largest gap: 14 + 11 + 5 flagged videos are from media outlets whose license for Brasileirao highlights
on YouTube is not documented in the repo. Do not whitelist on name alone.

## Coverage baseline (1500 FINISHED 2026 matches, single-video measure)
75.1% have one embeddable video with watchability >= 99%; 112 matches have no video.
Lowest: ACL2 13%, IDN 14%, PPL 22%, UNL 36%, CNL 42%, SPL 48%, BL1 52%, PD 55%, FRI 60%.
The 99% target is a combined primary + backup measure; competitions whose rights holder does not upload highlights
to YouTube for a region have a documented ceiling and must not be filled with unofficial channels.

## Execution result (2026-12-15)
- Pipeline fix deployed (commits e9a27986, 577ee2fe): unofficial channels are rejected unconditionally, backups need a tiered official channel.
- Migration `00017_official_channel_whitelist_additions.sql`: 18 clubs now use their own verified channel, and 25 verified official
  channels were added as competition backups (CDR, SPL, ENG2, EFL, FAC, UNL, FRI). Whitelist size 471 -> 496.
- Purge (season 2026 only): 209 primary and 34 backup videos from non-whitelisted channels removed, 33 resynced, then 30 official
  backups linked by backfill. Match 401879205 now has an official backup (Tottenham Hotspur, embeddable) instead of Cric7 Cool.
- 29 + 32 stale `highlight_videos` entries from clearly unofficial channels were removed (season 2026). German Football (DFB
  broadcaster) and Layvtime entries were restored after being removed by mistake.
- Matches without any video rose from 112 to about 300 of 1500 because videos from unofficial channels were removed; they are
  now honest `[NOT FOUND]`, not pirate uploads.

## Open items (need the owner)
1. Confirm broadcaster rights for group 3 (beIN NZ/Australia/Indonesia, ge tv, Fanatiz, Bandsports, Esporte na Band, UOL, R7, Metropoles, Indosiar) before whitelisting.
2. `supported_clubs` Necaxa uses channel `@Layvtime` (1.2M subscribers, Liga MX streaming). Confirm it is an official channel; Club Necaxa channels exist (UC9MFlukQZouuvQYCOFQZM_g, UC5AlVmH9bGg0DSmifC4GDhw).
3. Barnsley, Newport, MK Dons, Bradford and Grimsby were added as FAC/EFL backups only (not supported clubs).
4. The 99% worldwide target is measured per competition; recompute with a combined primary + backup measure after the next daemon cycles.

## Rights research and re-search (2026-12-16)
Web research confirmed these rights holders; channel ids verified with YouTube `channels.list`; migration `00018` added them:
- ge tv (Globo holds Brasileirao rights in both blocs, Lance / Meio e Mensagem), BRA.
- Fanatiz (international Liga Profesional rights outside Argentina and Brazil, through the 2026 season), ARG only.
  The 11 flagged Fanatiz videos were Brasileirao matches, so they remain rejected.
- Indosiar (Emtek, official BRI Super League broadcaster 2025/26 and 2026/27, Bola.com), IDN.
- beIN SPORTS NZ (FA Cup live in NZ 2025/26; LaLiga until 2026/27) and beIN SPORTS Australia (LaLiga until 2026/27).
Not added (no rights evidence found): UOL Esporte, Metropoles, Esporte na Band, Bandsports, beIN Indonesia, and R7 Esportes
(Record holds Brasileirao rights, but R7 is a portal channel, so it needs a Record TV channel id first).
Re-search (`--phase backfill --season 2026 --force`): 66 matches processed, 21 official primaries linked; matches without
any video fell from about 300 to 207 of 1500. About 600 more are deferred by the quota budget and continue after the daily quota reset.
Most remaining gaps are SPL 38, FRI 34, ECL 32, BRA 23, UNL 20, DED 18.

## Deep research round (2026-12-16)
- beIN SPORTS Indonesia (@beinsportsid, 2.76M subscribers) uploads match highlights for LaLiga, Europa League, Conference League and more.
  Rights confirmed for UEFA club competitions (Indonesia, non-exclusive) and LaLiga until 2026/27 (Sportcal, OTTVerse, AVIA, Soccerscene).
  Added by migration `00019` for CL, EL, ECL, PD.
- Scanned 32,544 recent uploads of 201 whitelisted channels against the 233 finished matches without a video: only 56 have a plausible
  official highlight by title (BRA 11, DED 9, SPL 6, DFB 4, BL1 4). Part of those are Fanatiz uploads of Brasileirao, which stay rejected.
  For the rest no official highlight exists in any whitelisted channel (SPL 28, ECL 27, FRI 26, UNL 15, DED 8, EL 6), or the title lacks both team names
  (for example Saudi Pro League posts name players only), so title matching cannot link them.
- Re-search runs linked 36 more primaries in total; matches without a video went from about 300 to 192 of 1500.
- Combined country coverage (primary + backup, any allowed country, per match): 69.3% of matches reach >= 99% of the countries seen
  in region data, mean 71.6%. Weakest: SUD, FRI 5%, ACL2 12%, UNL 16%, CNL 31%, DFB 38%, ECL 38%, BL1 49%, PPL 51%, EL 57%.
- The 99% worldwide target is not reachable today without unofficial channels: many rights holders geo-lock their YouTube uploads
  (for example national-team and regional rights). Remaining gaps need either a worldwide official source (league or federation channel)
  or regional rights holders to be added country by country.
