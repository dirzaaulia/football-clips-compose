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
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function fetchMatchRow(baseUrl: string, id: string): Promise<MatchMetaRow | null> {
  if (!/^\d+$/.test(id)) return null;
  const cols = 'id,home_team_name,away_team_name,competition_name,home_score,away_score,status,highlight_video_id';
  const url = `${baseUrl.replace(/\/+$/, '')}/matches?id=eq.${id}&select=${cols}&limit=1`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const rows = (await res.json()) as MatchMetaRow[];
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

function renderDynamicOgSvg(match: MatchMetaRow): string {
  const home = escapeHtml(match.home_team_name || 'Home');
  const away = escapeHtml(match.away_team_name || 'Away');
  const comp = escapeHtml(match.competition_name || 'FootballClips Match Centre');
  const score = match.home_score != null && match.away_score != null ? `${match.home_score} - ${match.away_score}` : 'VS';
  const status = escapeHtml(match.status || 'SCHEDULED');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0B0C10"/>
  <rect x="40" y="40" width="1120" height="550" rx="28" fill="#121316" stroke="#DFFF00" stroke-opacity="0.35" stroke-width="2"/>
  <text x="90" y="120" fill="#DFFF00" font-family="system-ui, sans-serif" font-size="26" font-weight="800">${comp}</text>
  <text x="90" y="165" fill="#94A3B8" font-family="system-ui, sans-serif" font-size="20" font-weight="700">${status} | 2D PITCH STUDIO</text>
  <text x="600" y="305" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="52" font-weight="900">${home}  ${score}  ${away}</text>
  <text x="600" y="400" text-anchor="middle" fill="#38BDF8" font-family="system-ui, sans-serif" font-size="26" font-weight="700">Official Highlights, Spatial xG &amp; Zone 14 Telemetry</text>
  <text x="90" y="540" fill="#E2E8F0" font-family="system-ui, sans-serif" font-size="22" font-weight="700">fc.dirzaaulia.com</text>
</svg>`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const ogMatch = url.pathname.match(/^\/og\/match\/(\d+)\.svg$/);
    if (ogMatch) {
      const match = await fetchMatchRow(env.POSTGREST_BASE_URL, ogMatch[1]);
      if (!match) return new Response('Not found', { status: 404 });
      return new Response(renderDynamicOgSvg(match), {
        headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
      });
    }

    const originRes = await fetch(request);
    const contentType = originRes.headers.get('content-type') || '';
    const pageMatch = url.pathname.match(/^\/match\/(\d+)/);
    if (!pageMatch || !contentType.includes('text/html')) {
      return originRes;
    }

    const match = await fetchMatchRow(env.POSTGREST_BASE_URL, pageMatch[1]);
    if (!match) return originRes;

    const home = escapeHtml(match.home_team_name || 'Home');
    const away = escapeHtml(match.away_team_name || 'Away');
    const score = match.home_score != null && match.away_score != null ? ` (${match.home_score}-${match.away_score})` : '';
    const title = `${home} vs ${away}${score} - Match Centre | FootballClips`;
    const desc = `Official highlights, spatial xG shot map, and tactical breakdown for ${home} vs ${away} (${escapeHtml(match.competition_name || 'Football')}).`;
    const ogImg = `${env.PUBLIC_SITE_URL}/og/match/${match.id}.svg`;
    const html = (await originRes.text()).replace(
      '</head>',
      `<meta property="og:title" content="${title}"/><meta property="og:description" content="${desc}"/><meta property="og:image" content="${ogImg}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${title}"/><meta name="twitter:image" content="${ogImg}"/></head>`,
    );

    return new Response(html, {
      status: originRes.status,
      headers: { ...Object.fromEntries(originRes.headers), 'content-type': 'text/html; charset=utf-8' },
    });
  },
};
