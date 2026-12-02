# FootballClips Dynamic SEO & OpenGraph Edge Worker

Zero-cost Cloudflare Worker serving dynamic SVG OpenGraph previews at `/og/match/:id.svg` and injecting match-specific OpenGraph / Twitter meta tags on `/match/:id` requests under `https://fc.dirzaaulia.com`.

## Deploy

```bash
cd cloudflare/seo-meta-worker
npx wrangler deploy
```
