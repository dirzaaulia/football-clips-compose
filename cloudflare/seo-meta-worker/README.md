# FootballClips Dynamic SEO & OpenGraph Edge Worker

Zero-cost Cloudflare Worker streaming HTML via `HTMLRewriter` for `/match/:id` requests under `https://fc.dirzaaulia.com`.

- Validates `highlight_video_id` (`11`-char YouTube ID) and emits JPEG `og:image` (`https://i.ytimg.com/vi/<id>/hqdefault.jpg`) with `/app_icon.png` fallback for crisp social previews.
- Caches PostgREST metadata reads at Cloudflare edge (`cacheTtl: 180`) with `AbortSignal.timeout(3500)` failing open to origin.

## Verify & Deploy

```bash
cd cloudflare/seo-meta-worker
npm run typecheck
npx wrangler deploy
```
