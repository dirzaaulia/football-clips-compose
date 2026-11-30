import type { MatchRecord } from './database';
import type { MiddlewareHighlight } from './middleware-types';

const COMP_COUNTRY_MAP: Record<string, { country: string; flag: string }> = {
  PL: { country: 'England', flag: 'https://flagcdn.com/w40/gb-eng.png' },
  PD: { country: 'Spain', flag: 'https://flagcdn.com/w40/es.png' },
  BL1: { country: 'Germany', flag: 'https://flagcdn.com/w40/de.png' },
  SA: { country: 'Italy', flag: 'https://flagcdn.com/w40/it.png' },
  FL1: { country: 'France', flag: 'https://flagcdn.com/w40/fr.png' },
  DED: { country: 'Netherlands', flag: 'https://flagcdn.com/w40/nl.png' },
  PPL: { country: 'Portugal', flag: 'https://flagcdn.com/w40/pt.png' },
  BSA: { country: 'Brazil', flag: 'https://flagcdn.com/w40/br.png' },
  CL: { country: 'Europe', flag: 'https://flagcdn.com/w40/eu.png' },
  EC: { country: 'Europe', flag: 'https://flagcdn.com/w40/eu.png' },
  SPL: { country: 'Saudi Arabia', flag: 'https://flagcdn.com/w40/sa.png' },
  MLS: { country: 'USA', flag: 'https://flagcdn.com/w40/us.png' },
};

export interface FilterOption {
  name: string;
  count: number;
  logo: string;
}

export function enrichDatabaseMatch(m: MatchRecord): MatchRecord {
  const comp = COMP_COUNTRY_MAP[m.competition_id];
  return {
    ...m,
    country_name: comp?.country || m.country_name || 'International',
    country_logo: comp?.flag || m.country_logo || null,
  };
}

function extractYouTubeId(url: string): string {
  const match = url.match(/(?:embed\/|v=|vi\/|youtu\.be\/|\/v\/)([\w-]{11})/);
  return match ? match[1] : '';
}

function extractTeamsFromTitle(title: string): { home: string; away: string } {
  const clean = title.replace(/^[^:]+:\s*/, '').replace(/\s*Highlights.*$/i, '');
  const parts = clean.split(/\s+vs\.?\s+/i);
  if (parts.length >= 2) {
    return { home: parts[0].trim(), away: parts[1].trim() };
  }
  return { home: title, away: '' };
}

export function middlewareHighlightToMatchRecord(item: MiddlewareHighlight): MatchRecord {
  const videoId = extractYouTubeId(item.embedUrl || item.url);
  const homeTeam = item.match?.homeTeam?.name || extractTeamsFromTitle(item.title).home;
  const awayTeam = item.match?.awayTeam?.name || extractTeamsFromTitle(item.title).away;

  return {
    id: `mw-${item.id}`,
    competition_id: item.match?.league?.id ? String(item.match.league.id) : 'MW',
    competition_name: item.match?.league?.name || item.channel || 'Official Highlight',
    utc_date: item.match?.date || new Date().toISOString(),
    status: 'FINISHED',
    home_team: homeTeam,
    away_team: awayTeam,
    home_team_name: homeTeam,
    away_team_name: awayTeam,
    home_team_crest: item.match?.homeTeam?.logo || null,
    away_team_crest: item.match?.awayTeam?.logo || null,
    home_score: null,
    away_score: null,
    highlight_video_id: videoId,
    recap_analysis: null,
    country_name: item.match?.country?.name || null,
    country_logo: item.match?.country?.logo || null,
  };
}

export function extractFilterOptions(matches: MatchRecord[]): {
  countries: FilterOption[];
  leagues: FilterOption[];
} {
  const countryCounts = new Map<string, { count: number; logo: string }>();
  const leagueCounts = new Map<string, { count: number; logo: string }>();

  for (const m of matches) {
    if (m.country_name) {
      const cur = countryCounts.get(m.country_name) || { count: 0, logo: m.country_logo || '' };
      countryCounts.set(m.country_name, { count: cur.count + 1, logo: cur.logo || m.country_logo || '' });
    }
    if (m.competition_name) {
      const cur = leagueCounts.get(m.competition_name) || { count: 0, logo: '' };
      leagueCounts.set(m.competition_name, { count: cur.count + 1, logo: cur.logo });
    }
  }

  const countries = Array.from(countryCounts.entries())
    .map(([name, data]) => ({ name, count: data.count, logo: data.logo }))
    .sort((a, b) => b.count - a.count);

  const leagues = Array.from(leagueCounts.entries())
    .map(([name, data]) => ({ name, count: data.count, logo: data.logo }))
    .sort((a, b) => b.count - a.count);

  return { countries, leagues };
}
