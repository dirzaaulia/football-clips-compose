import { DbFinishedMatch, TelemetryEvent } from './types';
import {
  extractTimestampFromText,
  parseCandidateVerdict,
  processCycleEvents,
} from './mapperCycleParser';
import { parseRegionObj } from './availabilityMarkets';

export { extractTimestampFromText, parseCandidateVerdict, processCycleEvents };

export interface ClubNameEntry {
  name: string;
  shortName?: string;
  crestUrl?: string;
}

export interface ChannelLookupMap {
  compHandles?: Record<string, string[]>;
  clubHandles?: Record<string, string>;
  broadcasters?: Record<string, { name: string; handle: string; tier: number }>;
  channelIdToName?: Record<string, string>;
  clubNamesById?: Record<number, ClubNameEntry>;
}

export function resolveDbMatchTargets(dm: DbFinishedMatch, lookup?: ChannelLookupMap): string[] {
  const handles: string[] = [];
  const addHandle = (h?: string) => {
    if (!h) return;
    const clean = h.startsWith('@') ? h : `@${h}`;
    if (!handles.some((x) => x.toLowerCase() === clean.toLowerCase())) handles.push(clean);
  };
  if (lookup?.clubHandles) {
    addHandle(lookup.clubHandles[dm.home_team_name.toLowerCase().trim()]);
    addHandle(lookup.clubHandles[dm.away_team_name.toLowerCase().trim()]);
  }
  if (dm.competition_id && lookup?.compHandles?.[dm.competition_id]) {
    for (const ch of lookup.compHandles[dm.competition_id]) addHandle(ch);
  }
  return handles;
}

const HIGHLIGHT_CODES = new Set([
  'SEARCH_START', 'CHANNEL_SCAN', 'CANDIDATE_ITEM', 'AI_EVAL', 'COOLDOWN',
  'LINKED', 'NOT_FOUND', 'DISCOVERY', 'RSS_DISCOVERY', 'API_CHANNEL_FALLBACK',
  'API_GENERAL_SEARCH', 'CANDIDATE_ACCEPTED', 'CANDIDATE_REJECTED', 'UPGRADE_ATTEMPT',
  'RESULT_EMPTY', 'RESULT_UNLINKED', 'CHANNEL_EMPTY',
]);

export function isHighlightEvent(ev: TelemetryEvent): boolean {
  const pipe = (ev.pipeline || '').toLowerCase();
  const sub = (ev.subsystem || '').toUpperCase();
  if (pipe === 'youtube' || pipe === 'highlight' || sub === 'YOUTUBE' || sub === 'HIGHLIGHT') return true;
  if (ev.code && HIGHLIGHT_CODES.has(ev.code)) return true;
  const text = ev.event_text || '';
  return (
    text.includes('YOUTUBE') ||
    text.includes('Searching official') ||
    text.includes('Cooldown') ||
    text.includes('CANDIDATE') ||
    text.includes('CHANNEL SCAN') ||
    text.includes('RSS DISCOVERY')
  );
}

export function extractMatchTitleFromText(text: string): string | null {
  if (text.includes('Searching official highlights for:')) {
    return text.replace(/.*Searching official highlights for:\s*/i, '').replace(/\s*\(\d{4}-\d{2}-\d{2}\).*/, '').trim();
  }
  const cd = text.match(/(?:Cooldown guardrail active for|\[COOLDOWN\])\s*([^:]+):/i);
  if (cd) return cd[1].trim();

  const contextual = text.match(/(?:found for|mapped for:?|candidates \(|guardrail active for)\s*([\p{L}\p{N}\s.'-]+ vs [\p{L}\p{N}\s.'-]+?)(?:\.|\)|:|$)/iu);
  if (contextual) return contextual[1].trim();

  const vsMatch = text.match(/([\p{L}\p{N}\s.'-]+ vs [\p{L}\p{N}\s.'-]+)/iu);
  if (vsMatch) {
    let clean = vsMatch[1].replace(/\.+$/, '').trim();
    clean = clean.replace(/^(?:No eligible highlight candidates found for|All detected candidates \(|No official YouTube handles mapped for:?)\s*/i, '').trim();
    return clean;
  }
  return null;
}

export function resolveChannelTier(
  handle?: string,
  compId?: string,
  homeTeam?: string,
  awayTeam?: string,
  lookup?: ChannelLookupMap,
): string {
  if (!handle) return 'Official Broadcaster';
  const clean = handle.startsWith('@') ? handle.toLowerCase() : `@${handle.toLowerCase()}`;

  if (homeTeam && lookup?.clubHandles?.[homeTeam.toLowerCase().trim()]?.toLowerCase() === clean) {
    return 'Tier 1 · Official Club Channel';
  }
  if (awayTeam && lookup?.clubHandles?.[awayTeam.toLowerCase().trim()]?.toLowerCase() === clean) {
    return 'Tier 1 · Official Club Channel';
  }
  if (compId && lookup?.compHandles?.[compId]?.some((h) => h.toLowerCase() === clean)) {
    return 'Tier 1 · Official League Channel';
  }
  if (lookup?.broadcasters) {
    for (const b of Object.values(lookup.broadcasters)) {
      if (b.handle.toLowerCase() === clean) {
        return b.tier === 3 ? 'Tier 3 · Domestic Broadcaster' : 'Tier 2 · Regional Broadcaster';
      }
    }
  }
  return 'Official Broadcaster';
}

export function resolveWorldwideAvailability(regionInfo: unknown): { text: string; percentage: number } {
  const info = parseRegionObj(regionInfo);
  if (!info) return { text: '249/249 countries (100% Worldwide)', percentage: 100 };
  if (info.status === 'UNAVAILABLE') return { text: 'Unavailable in region', percentage: 0 };

  if (Array.isArray(info.allowed) && info.allowed.length > 0) {
    const count = info.allowed.length;
    const pct = Math.min(100, Math.round((count / 249) * 100));
    return { text: `${count}/249 countries (${pct}% Worldwide)`, percentage: pct };
  }
  if (Array.isArray(info.blocked) && info.blocked.length > 0) {
    const count = Math.max(0, 249 - info.blocked.length);
    const pct = Math.round((count / 249) * 100);
    return { text: `${count}/249 countries (${pct}% Worldwide)`, percentage: pct };
  }
  if (typeof info.watchability_pct === 'number' && info.watchability_pct > 0 && info.watchability_pct < 100) {
    const pct = Math.min(100, Math.round(info.watchability_pct));
    const count = Math.round((info.watchability_pct / 100) * 249);
    return { text: `${count}/249 countries (${pct}% Worldwide)`, percentage: pct };
  }
  return { text: '249/249 countries (100% Worldwide)', percentage: 100 };
}
