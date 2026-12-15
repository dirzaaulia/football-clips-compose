interface Env {
  PUBLIC_SITE_URL: string;
  POSTGREST_BASE_URL: string;
  API_GATEWAY_BASE_URL: string;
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

// Linear-time trim: avoids the quadratic backtracking of /\/+$/ on long slash runs.
function trimTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end -= 1;
  return value.slice(0, end);
}

async function fetchMatchRow(baseUrl: string, id: string): Promise<MatchMetaRow | null> {
  if (!/^\d+$/.test(id)) return null;
  const cols = 'id,home_team_name,away_team_name,competition_name,home_score,away_score,status,highlight_video_id,utc_date';
  const url = `${trimTrailingSlashes(baseUrl)}/matches?id=eq.${id}&select=${cols}&limit=1`;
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
  return `${trimTrailingSlashes(siteUrl)}/app_icon.png`;
}

function buildMetaInjection(siteUrl: string, match: MatchMetaRow): { title: string; tags: string } {
  const home = escapeHtml(match.home_team_name || 'Home');
  const away = escapeHtml(match.away_team_name || 'Away');
  const score = match.home_score != null && match.away_score != null ? ` (${match.home_score}-${match.away_score})` : '';
  const title = `${home} vs ${away}${score} - Match Centre | FootballClips`;
  const comp = escapeHtml(match.competition_name || 'Football');
  const desc = `Official highlights, spatial xG shot map, and tactical breakdown for ${home} vs ${away} (${comp}).`;
  const canonical = `${trimTrailingSlashes(siteUrl)}/match/${match.id}`;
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

const FORWARD_ADMIN_HEADERS = [
  'Accept',
  'Content-Type',
  'Authorization',
  'Cf-Access-Jwt-Assertion',
  'X-App-Client',
  'Prefer',
];

async function handleTelemetryAdminProxy(request: Request, url: URL, env: Env): Promise<Response> {
  const targetPath = url.pathname.slice('/telemetry-api'.length);
  if (!targetPath.startsWith('/v1/admin/')) {
    return new Response(JSON.stringify({ error: 'NOT_FOUND' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const upstreamUrl = `${trimTrailingSlashes(env.API_GATEWAY_BASE_URL)}${targetPath}${url.search}`;
  const headers = new Headers();
  for (const name of FORWARD_ADMIN_HEADERS) {
    const val = request.headers.get(name);
    if (val) headers.set(name, val);
  }
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  return fetch(upstreamUrl, {
    method: request.method,
    headers,
    ...(hasBody ? { body: request.body } : {}),
    signal: AbortSignal.timeout(15000),
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/telemetry-login' || url.pathname.startsWith('/telemetry-login/')) {
      return Response.redirect('https://fc.dirzaaulia.com/telemetry', 302);
    }
    if (url.pathname.startsWith('/telemetry-api/')) {
      return handleTelemetryAdminProxy(request, url, env);
    }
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
