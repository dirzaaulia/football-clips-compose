interface Env {
  PUBLIC_SITE_URL: string;
  POSTGREST_BASE_URL: string;
}

interface MatchMetaRow {
  id: number;
  home_team_name?: string;
  away_team_name?: string;
  competition_name?: string;
  home_score?: number | null;
  away_score?: number | null;
  status?: string;
  highlight_video_id?: string | null;
  utc_date?: string | null;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchMatchRow(baseUrl: string, id: string): Promise<MatchMetaRow | null> {
  if (!/^\d+$/.test(id)) return null;
  const cols = 'id,home_team_name,away_team_name,competition_name,home_score,away_score,status,highlight_video_id,utc_date';
  const url = `${baseUrl.replace(/\/+$/, '')}/matches?id=eq.${id}&select=${cols}&limit=1`;
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
      cf: { cacheTtl: 180, cacheEverything: true },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as MatchMetaRow[];
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

function resolveOgImage(siteUrl: string, match: MatchMetaRow): string {
  const vid = (match.highlight_video_id || '').trim();
  if (YOUTUBE_ID_RE.test(vid)) {
    return `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
  }
  return `${siteUrl.replace(/\/+$/, '')}/app_icon.png`;
}

function buildMetaInjection(siteUrl: string, match: MatchMetaRow): { title: string; tags: string } {
  const home = escapeHtml(match.home_team_name || 'Home');
  const away = escapeHtml(match.away_team_name || 'Away');
  const score = match.home_score != null && match.away_score != null ? ` (${match.home_score}-${match.away_score})` : '';
  const title = `${home} vs ${away}${score} - Match Centre | FootballClips`;
  const comp = escapeHtml(match.competition_name || 'Football');
  const desc = `Official highlights, spatial xG shot map, and tactical breakdown for ${home} vs ${away} (${comp}).`;
  const canonical = `${siteUrl.replace(/\/+$/, '')}/match/${match.id}`;
  const ogImg = resolveOgImage(siteUrl, match);
  const tags = [
    `<link rel="canonical" href="${canonical}"/>`,
    `<meta name="description" content="${desc}"/>`,
    `<meta property="og:title" content="${title}"/>`,
    `<meta property="og:description" content="${desc}"/>`,
    `<meta property="og:url" content="${canonical}"/>`,
    `<meta property="og:image" content="${ogImg}"/>`,
    `<meta property="og:image:width" content="480"/>`,
    `<meta property="og:image:height" content="360"/>`,
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${title}"/>`,
    `<meta name="twitter:description" content="${desc}"/>`,
    `<meta name="twitter:image" content="${ogImg}"/>`,
  ].join('');
  return { title, tags };
}

function rewriteMatchHead(res: Response, siteUrl: string, match: MatchMetaRow): Response {
  const { title, tags } = buildMetaInjection(siteUrl, match);
  let replacedTitle = false;
  return new HTMLRewriter()
    .on('title', {
      element(el) {
        if (!replacedTitle) {
          replacedTitle = true;
          el.setInnerContent(title);
        }
      },
    })
    .on('head > link[rel="canonical"], head > meta[name="description"], head > meta[property^="og:"], head > meta[name^="twitter:"]', {
      element(el) {
        el.remove();
      },
    })
    .on('head', {
      element(el) {
        el.append(tags, { html: true });
      },
    })
    .transform(res);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const originRes = await fetch(request, { signal: AbortSignal.timeout(4500) }).catch(() => null);
    if (!originRes) return fetch(request);

    const contentType = originRes.headers.get('content-type') || '';
    const pageMatch = url.pathname.match(/^\/match\/(\d+)/);
    if (!pageMatch || !contentType.includes('text/html')) {
      return originRes;
    }

    const match = await fetchMatchRow(env.POSTGREST_BASE_URL, pageMatch[1]);
    if (!match) return originRes;

    const rewritten = rewriteMatchHead(originRes, env.PUBLIC_SITE_URL, match);
    rewritten.headers.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    return rewritten;
  },
};
