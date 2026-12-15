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

## Next steps
1. Deploy the pipeline fix (`acceptCandidateChannel` hard-rejects unofficial channels) with `oracle/deploy-local.sh`.
2. Verify group 2 channel ids and insert them; confirm group 3 rights with the owner.
3. Run `--phase official-audit --season 2026` for real (quota budget 3000), then `--phase backfill --backups-only`.
4. Re-run the coverage query and update this report.
