# Highlight Verification Report

Last run: **2026-12-16 03:12** (UTC)  
Result: **PASS**  
Scope: active season, finished matches. Whitelisted channels: 489. YouTube quota used: 33 units.

| Metric | Value |
|---|---|
| Matches with a linked highlight | 1501 |
| Finished matches past grace without highlight | 233 |
| Never swept by the pipeline | 8 |
| Linked matches reaching >=99% of countries | 85.5% |
| Criteria violations | 0 |

Criteria checked per video: whitelisted official channel, published after kickoff+30m, duration 45..2400s, football title, team names match, primary differs from backup, highlight_videos consistent with linked columns.

| Competition | Finished | Linked | >=99% countries |
|---|---|---|---|
| ACL | 16 | 16 | 15 |
| ACL2 | 16 | 15 | 15 |
| ARG | 47 | 46 | 46 |
| BEL1 | 18 | 18 | 18 |
| BL1 | 90 | 86 | 34 |
| BRA | 63 | 50 | 46 |
| CDR | 91 | 83 | 83 |
| CIT | 4 | 4 | 4 |
| CL | 108 | 105 | 89 |
| CNL | 26 | 19 | 2 |
| DED | 71 | 56 | 52 |
| DFB | 24 | 18 | 18 |
| ECL | 90 | 50 | 43 |
| EFL | 9 | 9 | 8 |
| EL | 90 | 77 | 43 |
| ENG2 | 48 | 48 | 48 |
| FAC | 60 | 60 | 60 |
| FL1 | 88 | 81 | 79 |
| FRI | 40 | 3 | 2 |
| IDN | 71 | 70 | 7 |
| JPN1 | 30 | 30 | 30 |
| LIB | 1 | 1 | 1 |
| MEX1 | 8 | 7 | 7 |
| MLS | 104 | 97 | 97 |
| PD | 103 | 102 | 98 |
| PL | 110 | 109 | 108 |
| PPL | 63 | 60 | 60 |
| SA | 109 | 104 | 104 |
| SPL | 64 | 28 | 28 |
| SUD | 1 | 0 | 0 |
| TUR1 | 27 | 27 | 27 |
| UNL | 44 | 22 | 11 |

No violations.

Re-run: `cd core-go && go run ./cmd/fc-verify-highlights` (needs DATABASE_URL and YOUTUBE_API_KEY). The daemon runs the same checks daily as `[DAILY_AUDIT]`.
