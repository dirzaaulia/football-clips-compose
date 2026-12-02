import { DbFinishedMatch, MatchCycleRun, MatchWaterfall, TelemetryEvent } from './types';
import { computeNextCycleSchedule } from './scheduleHelper';
import {
  isHighlightEvent,
  extractMatchTitleFromText,
  ChannelLookupMap,
  processCycleEvents,
  resolveChannelTier,
  resolveWorldwideAvailability,
} from './mapperHelper';
import { resolveCumulativeAvailability } from './availabilityHelper';
import { WaterfallTraceRow, mapTraceToCycleRun } from './waterfallTraceHelper';

export interface TelemetryWaterfallIndexes {
  dbMap: Map<string, DbFinishedMatch>;
  dbTitleMap: Map<string, DbFinishedMatch>;
  traceMap: Map<string, WaterfallTraceRow[]>;
  matchMap: Map<string, TelemetryEvent[]>;
}

export function indexTelemetryWaterfallInputs(
  events: TelemetryEvent[],
  dbMatches: DbFinishedMatch[],
  waterfallTraces: WaterfallTraceRow[],
): TelemetryWaterfallIndexes {
  const dbMap = new Map<string, DbFinishedMatch>();
  const dbTitleMap = new Map<string, DbFinishedMatch>();
  for (const dm of dbMatches) {
    dbMap.set(String(dm.id), dm);
    dbTitleMap.set(`${dm.home_team_name} vs ${dm.away_team_name}`.toLowerCase().trim(), dm);
  }
  const traceMap = new Map<string, WaterfallTraceRow[]>();
  for (const t of waterfallTraces) {
    const mid = t.metadata?.match_id ? String(t.metadata.match_id) : undefined;
    if (!mid) continue;
    if (!traceMap.has(mid)) traceMap.set(mid, []);
    traceMap.get(mid)!.push(t);
  }
  const matchMap = groupHighlightTelemetryEvents(events);
  return { dbMap, dbTitleMap, traceMap, matchMap };
}

function groupHighlightTelemetryEvents(events: TelemetryEvent[]): Map<string, TelemetryEvent[]> {
  const matchMap = new Map<string, TelemetryEvent[]>();
  for (const ev of events) {
    if (!isHighlightEvent(ev)) continue;
    const text = ev.event_text || '';
    if (text.includes('WEBSUB') || text.includes('[UNLINKED & UPGRADE SWEEP]') || text.includes('[CLEANUP]')) continue;
    const key = ev.match_id ? String(ev.match_id) : extractMatchTitleFromText(text);
    if (!key) continue;
    if (!matchMap.has(key)) matchMap.set(key, []);
    matchMap.get(key)!.push(ev);
  }
  return matchMap;
}

export function buildMatchCycleTimeline(
  key: string,
  rawEvList: TelemetryEvent[],
  traceMap: Map<string, WaterfallTraceRow[]>,
  channelLookup?: ChannelLookupMap,
): { finalCycles: MatchCycleRun[]; latest: MatchCycleRun } {
  const cycleMap = new Map<number | string, TelemetryEvent[]>();
  let synthetic = 1;
  for (let i = 0; i < rawEvList.length; i++) {
    const ev = rawEvList[i];
    if (i > 0 && (ev.code === 'SEARCH_START' || (ev.event_text || '').includes('Searching official'))) {
      synthetic++;
    }
    const cId = ev.cycle_id ?? `synth-${synthetic}`;
    if (!cycleMap.has(cId)) cycleMap.set(cId, []);
    cycleMap.get(cId)!.push(ev);
  }
  const cycles = Array.from(cycleMap.entries())
    .map(([cId, cEvents]) => processCycleEvents(cEvents, typeof cId === 'number' ? cId : undefined))
    .reverse();
  const traceCycles = (traceMap.get(key) || []).map((tr) => mapTraceToCycleRun(tr, channelLookup));
  const finalCycles = traceCycles.length > 0 ? traceCycles : cycles;
  return { finalCycles, latest: finalCycles[0] || processCycleEvents(rawEvList) };
}

export function extractTelemetryMatchMeta(
  key: string,
  rawEvList: TelemetryEvent[],
  dm?: DbFinishedMatch,
) {
  let title = dm ? `${dm.home_team_name} vs ${dm.away_team_name}` : (/^\d+$/.test(key) ? '' : key);
  let matchDate = dm?.utc_date ? dm.utc_date.split('T')[0] : '';
  let compId = dm?.competition_id;
  let compName = dm?.competition_name;
  let homeScore = dm?.home_score ?? null;
  let awayScore = dm?.away_score ?? null;
  for (const ev of rawEvList) {
    const attrs = ev.attributes as Record<string, unknown> | undefined;
    if (attrs) {
      if (!title && attrs.match_title) title = String(attrs.match_title);
      if (!title && attrs.home_team && attrs.away_team) title = `${attrs.home_team} vs ${attrs.away_team}`;
      if (!compId && attrs.competition_id) compId = String(attrs.competition_id);
      if (!compName && attrs.competition_name) compName = String(attrs.competition_name);
      if (homeScore === null && attrs.home_score !== undefined) homeScore = Number(attrs.home_score);
      if (awayScore === null && attrs.away_score !== undefined) awayScore = Number(attrs.away_score);
    }
    if (!matchDate) {
      const dmMatch = (ev.event_text || '').match(/\b\d{4}-\d{2}-\d{2}\b/);
      if (dmMatch) matchDate = dmMatch[0];
    }
  }
  if (!title) {
    title = rawEvList.map((e) => extractMatchTitleFromText(e.event_text || '')).find(Boolean) || '';
  }
  return { title, matchDate, compId, compName, homeScore, awayScore };
}

export function buildWaterfallFromMatchGroup(
  key: string,
  rawEvList: TelemetryEvent[],
  indexes: TelemetryWaterfallIndexes,
  channelLookup?: ChannelLookupMap,
): MatchWaterfall | null {
  const { finalCycles, latest } = buildMatchCycleTimeline(key, rawEvList, indexes.traceMap, channelLookup);
  const dm = indexes.dbMap.get(key) || indexes.dbTitleMap.get(key.toLowerCase().trim());
  const meta = extractTelemetryMatchMeta(key, rawEvList, dm);
  const outcomeId = latest.outcomeVideoId || dm?.highlight_video_id || undefined;
  const linkedChannel = resolveOutcomeChannel(dm, latest, outcomeId);
  const homeTeam = dm?.home_team_name || (meta.title.includes(' vs ') ? meta.title.split(' vs ')[0].trim() : '');
  const awayTeam = dm?.away_team_name || (meta.title.includes(' vs ') ? meta.title.split(' vs ')[1].trim() : '');
  const isLinked = Boolean(outcomeId);
  const linkedTier = isLinked ? resolveChannelTier(linkedChannel, meta.compId, homeTeam, awayTeam, channelLookup) : undefined;
  const cumulativeAvail = isLinked && dm ? resolveCumulativeAvailability(dm) : undefined;
  const avail = cumulativeAvail || (isLinked ? resolveWorldwideAvailability(dm?.youtube_region_info) : undefined);
  const ingestionSource = isLinked ? resolveOutcomeSource(dm, latest, outcomeId) : undefined;
  if (isLinked) {
    applyLinkedOutcomeDefaults(latest, meta.title, outcomeId, avail, ingestionSource, linkedChannel, linkedTier, cumulativeAvail);
  }
  const sched = !isLinked ? computeNextCycleSchedule(dm?.utc_date, dm?.last_youtube_check) : undefined;
  if (sched) {
    latest.nextCycleEta = sched.nextCycleEta;
    latest.nextCycleTimestamp = sched.nextCycleTimestamp;
  }
  if (!meta.title || /^\d+$/.test(meta.title) || meta.title === 'General Routine' || meta.title === 'global') return null;
  if (dm?.status && dm.status !== 'FINISHED') return null;
  if (meta.matchDate && new Date(meta.matchDate).getTime() > Date.now()) return null;
  return toMatchWaterfallRecord(key, meta, dm, finalCycles, latest, isLinked, outcomeId, linkedChannel, linkedTier, avail, cumulativeAvail, ingestionSource, sched);
}

function resolveOutcomeChannel(dm: DbFinishedMatch | undefined, latest: MatchCycleRun, outcomeId?: string): string | undefined {
  if (dm?.highlight_videos && Array.isArray(dm.highlight_videos) && dm.highlight_videos.length > 0) {
    return dm.highlight_videos[0].channel_handle || dm.highlight_videos[0].channel_name;
  }
  if (outcomeId) {
    const verdict = latest.step3Verdicts.find((c) => c.candidateId === outcomeId);
    if (verdict) return verdict.channel;
  }
  return latest.step4Outcome.match(/channel\s+(@[a-zA-Z0-9_-]+)/i)?.[1];
}

function resolveOutcomeSource(dm: DbFinishedMatch | undefined, latest: MatchCycleRun, outcomeId?: string): MatchWaterfall['ingestionSource'] {
  if (dm?.highlight_videos && Array.isArray(dm.highlight_videos) && dm.highlight_videos.length > 0) {
    const src = dm.highlight_videos[0].source;
    if (src === 'WEBSUB' || src === 'RSS' || src === 'API' || src === 'MANUAL') return src;
  }
  const v = latest.step3Verdicts.find((c) => c.candidateId === outcomeId);
  if (v?.source === 'RSS' || v?.source === 'WEBSUB' || v?.source === 'API') return v.source;
  return 'RSS';
}

function applyLinkedOutcomeDefaults(
  latest: MatchCycleRun, title: string, outcomeId?: string,
  avail?: { text?: string; percentage?: number }, ingestionSource?: MatchWaterfall['ingestionSource'],
  linkedChannel?: string, linkedTier?: MatchWaterfall['linkedChannelTier'], cumulativeAvail?: MatchWaterfall['cumulativeAvailability'],
): void {
  latest.status = 'LINKED';
  latest.outcomeVideoId = outcomeId;
  latest.outcomeVideoUrl = `https://youtu.be/${outcomeId}`;
  latest.linkedChannelHandle = linkedChannel;
  latest.linkedChannelTier = linkedTier;
  latest.worldwideAvailabilityText = avail?.text;
  latest.worldwidePercentage = avail?.percentage;
  latest.cumulativeAvailability = cumulativeAvail;
  latest.ingestionSource = ingestionSource;
  latest.stoppedAtStep = undefined;
  latest.stoppedReason = undefined;
  if (!latest.step4Outcome || latest.step4Outcome.startsWith('No highlight') || latest.step4Outcome.startsWith('No official highlight')) {
    latest.step4Outcome = `Official highlight linked: https://youtu.be/${outcomeId}${linkedChannel ? ` (${linkedChannel})` : ''}`;
  }
  if (latest.step1Channels.length === 0) latest.step1Channels = [linkedChannel || 'Official Broadcaster Channel'];
  if (latest.step2Candidates.length === 0 && outcomeId) latest.step2Candidates = [outcomeId];
  if ((!latest.candidatesList || latest.candidatesList.length === 0) && outcomeId) {
    latest.candidatesList = [{ videoId: outcomeId, title: `${title} Highlights`, channel: linkedChannel || 'Official Broadcaster', watchabilityPct: avail?.percentage ?? 100, source: ingestionSource, isEmbeddable: true }];
  }
  if (latest.step3Verdicts.length === 0 && outcomeId) {
    latest.step3Verdicts = [{ candidateId: outcomeId, index: 1, title: `${title} Highlights`, channel: linkedChannel || 'Official Broadcaster', url: `https://youtu.be/${outcomeId}`, isAccepted: true, verdictReason: 'Verified official match highlight linked', evaluator: 'PIPELINE_LINKED', score: 100, source: ingestionSource }];
  }
}

function toMatchWaterfallRecord(
  key: string, meta: ReturnType<typeof extractTelemetryMatchMeta>, _dm: DbFinishedMatch | undefined,
  finalCycles: MatchCycleRun[], latest: MatchCycleRun, isLinked: boolean, outcomeId?: string,
  linkedChannel?: string, linkedTier?: MatchWaterfall['linkedChannelTier'], avail?: { text?: string; percentage?: number },
  cumulativeAvail?: MatchWaterfall['cumulativeAvailability'], ingestionSource?: MatchWaterfall['ingestionSource'],
  sched?: { nextCycleEta?: string; nextCycleTimestamp?: string },
): MatchWaterfall {
  return {
    matchId: key, title: meta.title, date: meta.matchDate, timestamp: latest.timestamp,
    homeScore: meta.homeScore, awayScore: meta.awayScore, competitionId: meta.compId, competitionName: meta.compName,
    status: isLinked ? 'LINKED' : latest.status, step1Channels: latest.step1Channels,
    step2Candidates: latest.step2Candidates, step3Verdicts: latest.step3Verdicts, step4Outcome: latest.step4Outcome,
    outcomeVideoId: outcomeId, outcomeVideoUrl: outcomeId ? `https://youtu.be/${outcomeId}` : undefined,
    linkedChannelHandle: linkedChannel, linkedChannelTier: linkedTier,
    worldwideAvailabilityText: avail?.text, worldwidePercentage: avail?.percentage, cumulativeAvailability: cumulativeAvail,
    ingestionSource, stoppedAtStep: latest.stoppedAtStep, stoppedReason: latest.stoppedReason,
    nextCycleEta: sched?.nextCycleEta, nextCycleTimestamp: sched?.nextCycleTimestamp, cycles: finalCycles,
  };
}
