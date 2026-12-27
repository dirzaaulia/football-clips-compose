import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.NEXT_PUBLIC_DATABASE_URL || 'https://edge.fc.dirzaaulia.com')
  .replace(/\/rest\/v1\/?$/, '')
  .replace(/\/+$/, '');
const ROOT = fs.existsSync('src') ? process.cwd() : path.resolve('web');
const OUT_DIR = path.join(ROOT, 'public/editorial/covers');
const SNAPSHOT_PATH = path.join(ROOT, 'src/data/data-reports-snapshot.json');
const MANIFEST_PATH = path.join(ROOT, 'src/data/generated-covers.json');

const LEAGUE_ACCENTS = {
  'premier league': ['#38BDF8', '#DFFF00'],
  laliga: ['#F59E0B', '#EF4444'],
  'la liga': ['#F59E0B', '#EF4444'],
  'serie a': ['#38BDF8', '#10B981'],
  bundesliga: ['#EF4444', '#DFFF00'],
  'champions league': ['#7098F8', '#38BDF8'],
  'ligue 1': ['#3B82F6', '#DFFF00'],
  eredivisie: ['#F97316', '#38BDF8'],
};

function escXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hashSlug(slug) {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i += 1) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function accentPair(league, slug) {
  const key = String(league || '').toLowerCase();
  for (const [k, pair] of Object.entries(LEAGUE_ACCENTS)) {
    if (key.includes(k)) return pair;
  }
  const palette = [['#DFFF00', '#38BDF8'], ['#7098F8', '#10B981'], ['#38BDF8', '#F59E0B'], ['#10B981', '#DFFF00']];
  return palette[hashSlug(slug) % palette.length];
}

function renderMatchCover(art) {
  const [a1, a2] = accentPair(art.related_league, art.slug);
  const h = hashSlug(art.slug);
  const scoreMatch = String(art.title).match(/(\d+)\s*[-–]\s*(\d+)/);
  const score = scoreMatch ? `${scoreMatch[1]} - ${scoreMatch[2]}` : 'FT';
  const titleLines = wrapLines(art.title, 34, 2);
  const pubDate = art.published_at ? new Date(art.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0B0C10"/><stop offset="100%" stop-color="#171A21"/></linearGradient></defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="${180 + (h % 260)}" cy="${140 + (h % 180)}" r="240" fill="${a1}" fill-opacity="0.11"/>
  <circle cx="${960 - (h % 220)}" cy="${480 - (h % 140)}" r="220" fill="${a2}" fill-opacity="0.10"/>
  <rect x="64" y="64" width="1072" height="502" rx="28" fill="#121316" fill-opacity="0.88" stroke="#FFFFFF" stroke-opacity="0.10" stroke-width="2"/>
  <line x1="600" y1="120" x2="600" y2="510" stroke="#FFFFFF" stroke-opacity="0.06" stroke-width="2"/>
  <circle cx="600" cy="315" r="88" fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="2"/>
  <rect x="108" y="108" width="290" height="40" rx="20" fill="${a1}" fill-opacity="0.16" stroke="${a1}" stroke-opacity="0.45"/>
  <text x="130" y="135" fill="${a1}" font-family="Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="1.5">${escXml((art.related_league || 'MATCH REPORT').toUpperCase())}</text>
  <text x="1092" y="135" text-anchor="end" fill="#A1A1AA" font-family="Arial, sans-serif" font-size="20" font-weight="600">${escXml(pubDate)}</text>
  <rect x="470" y="185" width="260" height="106" rx="22" fill="#0A0A0C" stroke="${a2}" stroke-opacity="0.55" stroke-width="2"/>
  <text x="600" y="256" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="64" font-weight="900" letter-spacing="3">${escXml(score)}</text>
  ${titleLines.map((ln, i) => `<text x="600" y="${365 + i * 54}" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="40" font-weight="800">${escXml(ln)}</text>`).join('\n  ')}
  <text x="600" y="518" text-anchor="middle" fill="#94A3B8" font-family="Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="1">FOOTBALL HIGHLIGHTS &amp; CLIPS  •  MATCH REPORT</text>
</svg>`;
}

function renderGuideCover(art) {
  const [a1, a2] = accentPair(art.related_league, art.slug);
  const h = hashSlug(art.slug);
  const lines = wrapLines(art.title, 32, 3);
  const bars = Array.from({ length: 7 }, (_, i) => 40 + (((h >> (i * 3)) & 15) * 10));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="#0D0F14"/>
  <circle cx="${1020 - (h % 200)}" cy="${160 + (h % 160)}" r="260" fill="${a1}" fill-opacity="0.12"/>
  <rect x="64" y="64" width="1072" height="502" rx="28" fill="#14171F" stroke="${a1}" stroke-opacity="0.28" stroke-width="2"/>
  ${bars.map((bh, i) => `<rect x="${860 + i * 32}" y="${430 - bh}" width="18" height="${bh}" rx="5" fill="${i % 2 === 0 ? a1 : a2}" fill-opacity="0.35"/>`).join('\n  ')}
  <text x="116" y="145" fill="${a1}" font-family="Arial, sans-serif" font-size="20" font-weight="800" letter-spacing="2">${escXml((art.category || 'FOOTBALL GUIDE').toUpperCase())}</text>
  <text x="116" y="178" fill="#94A3B8" font-family="Arial, sans-serif" font-size="18" font-weight="600">${escXml(art.related_league || 'European Football')}</text>
  ${lines.map((ln, i) => `<text x="116" y="${265 + i * 56}" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="42" font-weight="900">${escXml(ln)}</text>`).join('\n  ')}
  <text x="116" y="510" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="19" font-weight="600">Football Highlights &amp; Clips</text>
</svg>`;
}

function renderDataReportCover(rep) {
  const [, a2] = accentPair(rep.category, rep.slug);
  const lines = wrapLines(rep.title, 30, 3);
  const bars = (rep.heroBars?.length ? rep.heroBars : [50, 70, 90, 65, 80, 45, 75, 60]).slice(0, 8);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="#090B0E"/>
  <rect x="64" y="64" width="1072" height="502" rx="28" fill="#12141A" stroke="#DFFF00" stroke-opacity="0.35" stroke-width="2"/>
  <text x="112" y="138" fill="#DFFF00" font-family="Arial, sans-serif" font-size="19" font-weight="800" letter-spacing="2">${escXml((rep.category || 'STATS & REVIEWS').toUpperCase())}  •  ${escXml(rep.seasonLabel.toUpperCase())}</text>
  ${lines.map((ln, i) => `<text x="112" y="${218 + i * 52}" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="38" font-weight="900">${escXml(ln)}</text>`).join('\n  ')}
  <rect x="112" y="388" width="290" height="122" rx="20" fill="#0A0A0C" stroke="${a2}" stroke-opacity="0.5"/>
  <text x="142" y="458" fill="#DFFF00" font-family="Arial, sans-serif" font-size="54" font-weight="900">${escXml(rep.heroMetric)}</text>
  <text x="142" y="490" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="18" font-weight="600">${escXml(rep.heroMetricLabel)}</text>
  ${bars.map((pct, i) => {
    const bh = Math.max(24, Math.round((pct / 100) * 190));
    return `<rect x="${745 + i * 42}" y="${500 - bh}" width="28" height="${bh}" rx="6" fill="${i === 0 ? '#DFFF00' : '#38BDF8'}" fill-opacity="${i === 0 ? '0.95' : '0.6'}"/>`;
  }).join('\n  ')}
  <text x="112" y="540" fill="#94A3B8" font-family="Arial, sans-serif" font-size="16" font-weight="600">Source: Football Highlights &amp; Clips Match Archive</text>
</svg>`;
}

async function fetchPublishedArticles() {
  const url = `${BASE_URL}/rest/v1/editorial_articles?select=slug,title,category,related_league,published_at&status=eq.published&limit=200`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const manifest = {};
  let artCount = 0;
  try {
    const articles = await fetchPublishedArticles();
    for (const art of articles) {
      const svg = String(art.slug).startsWith('match-report-') ? renderMatchCover(art) : renderGuideCover(art);
      fs.writeFileSync(path.join(OUT_DIR, `${art.slug}.svg`), svg, 'utf8');
      manifest[art.slug] = `/editorial/covers/${art.slug}.svg`;
      artCount += 1;
    }
  } catch (err) {
    console.warn(`[covers] articles fetch skipped: ${err.message}`);
  }
  let repCount = 0;
  if (fs.existsSync(SNAPSHOT_PATH)) {
    const snap = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
    for (const rep of snap.reports || []) {
      fs.writeFileSync(path.join(OUT_DIR, `${rep.slug}.svg`), renderDataReportCover(rep), 'utf8');
      manifest[rep.slug] = `/editorial/covers/${rep.slug}.svg`;
      repCount += 1;
    }
  }
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`[covers] generated ${artCount} article covers + ${repCount} data-report covers`);
}

main();
