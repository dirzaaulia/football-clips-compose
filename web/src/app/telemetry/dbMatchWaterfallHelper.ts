import { DbFinishedMatch, MatchCycleRun, MatchWaterfall } from './types';
import { computeNextCycleSchedule } from './scheduleHelper';
import {
  ChannelLookupMap,
  resolveDbMatchTargets,
  resolveChannelTier,
  resolveWorldwideAvailability,
} from './mapperHelper';
import { resolveCumulativeAvailability } from './availabilityHelper';
import { WaterfallTraceRow, mapTraceToCycleRun } from './waterfallTraceHelper';

function resolveLinkedMeta(dm: DbFinishedMatch, isLinked: boolean) {
  let linkedChannel: string | undefined;
  let ingestionSource: MatchWaterfall['ingestionSource'];
  if (dm.highlight_videos && Array.isArray(dm.highlight_videos) && dm.highlight_videos.length > 0) {
    linkedChannel = dm.highlight_videos[0].channel_handle || dm.highlight_videos[0].channel_name;
    const src = dm.highlight_videos[0].source;
    if (src === 'WEBSUB' || src === 'RSS' || src === 'API' || src === 'MANUAL') ingestionSource = src;
  }
  if (!ingestionSource && isLinked) ingestionSource = 'RSS';
  return { linkedChannel, ingestionSource };
}

function applyAvailabilityCeiling(dm: DbFinishedMatch, cumulativeAvail?: ReturnType<typeof resolveCumulativeAvailability>) {
  if (!cumulativeAvail || cumulativeAvail.percentage >= 99) return;
  const ageHours = dm.utc_date ? (Date.now() - Date.parse(dm.utc_date)) / 3_600_000 : 0;
  const comp = (dm.competition_id || '').toUpperCase();
  if (comp === 'IDN') {
    cumulativeAvail.ceilingStatus = 'UNREACHABLE_99';
    cumulativeAvail.ceilingLabel = 'Indonesia-Only Rights';
  } else if (comp === 'BL1' && ageHours >= 48) {
    cumulativeAvail.ceilingStatus = 'UNREACHABLE_99';
    cumulativeAvail.ceilingLabel = 'DACH Geo-Ceiling';
  } else if (dm.backup_highlight_video_id || cumulativeAvail.isExhausted) {
    cumulativeAvail.ceilingStatus = 'UNREACHABLE_99';
    cumulativeAvail.ceilingLabel = 'Regional Rights Ceiling';
  } else {
    cumulativeAvail.ceilingStatus = 'RECOVERABLE';
    cumulativeAvail.ceilingLabel = 'Recoverable';
  }
}

function buildDefaultVerdictsAndOutcome(
  title: string, outcomeId: string | undefined, isLinked: boolean,
  linkedChannel: string | undefined, ingestionSource: MatchWaterfall['ingestionSource'],
  latestTrace: MatchCycleRun | undefined,
) {
  const step3Verdicts = latestTrace?.step3Verdicts?.length ? latestTrace.step3Verdicts : (isLinked && outcomeId ? [{
    candidateId: outcomeId, index: 1, title: `${title} Highlights`, channel: linkedChannel || 'Official Broadcaster',
    url: `https://youtu.be/${outcomeId}`, isAccepted: true, verdictReason: 'Verified official match highlight in datastore',
    evaluator: 'PIPELINE_LINKED', score: 100, source: ingestionSource,
  }] : []);
  const step4Outcome = (isLinked && latestTrace?.status === 'LINKED' && latestTrace.step4Outcome)
    ? latestTrace.step4Outcome
    : isLinked
    ? `Official highlight linked: https://youtu.be/${outcomeId}${linkedChannel ? ` (${linkedChannel})` : ''}`
    : latestTrace?.step4Outcome || 'Match finished in DB, awaiting next highlight processor run';
  return { step3Verdicts, step4Outcome };
}

function buildFallbackCycle(
  dm: DbFinishedMatch, title: string, date: string, outcomeId: string | undefined, isLinked: boolean,
  linkedChannel: string | undefined, linkedTier: MatchWaterfall['linkedChannelTier'],
  ingestionSource: MatchWaterfall['ingestionSource'], avail: ReturnType<typeof resolveWorldwideAvailability> | undefined,
  cumulativeAvail: ReturnType<typeof resolveCumulativeAvailability> | undefined,
  sched: ReturnType<typeof computeNextCycleSchedule> | undefined, latestTrace: MatchCycleRun | undefined,
  resolvedTargets: string[],
): MatchCycleRun {
  void dm;
  const step1Channels = latestTrace?.step1Channels?.length ? latestTrace.step1Channels : (
    resolvedTargets.length > 0 ? resolvedTargets : isLinked ? [linkedChannel || 'Official Broadcaster Linked in Database'] : ['Awaiting Highlight Sweep']
  );
  const step2Candidates = latestTrace?.step2Candidates?.length ? latestTrace.step2Candidates : (isLinked && outcomeId ? [outcomeId] : []);
  const candidatesList = latestTrace?.candidatesList?.length ? latestTrace.candidatesList : (isLinked && outcomeId ? [{
    videoId: outcomeId, title: `${title} Highlights`, channel: linkedChannel || 'Official Broadcaster',
    watchabilityPct: avail?.percentage ?? 100, source: ingestionSource, isEmbeddable: true,
  }] : []);
  const { step3Verdicts, step4Outcome } = buildDefaultVerdictsAndOutcome(title, outcomeId, isLinked, linkedChannel, ingestionSource, latestTrace);
  return {
    timestamp: date || 'Recently', step1Channels, step2Candidates, candidatesList, step3Verdicts, step4Outcome,
    outcomeVideoId: outcomeId, outcomeVideoUrl: outcomeId ? `https://youtu.be/${outcomeId}` : undefined,
    linkedChannelHandle: linkedChannel, linkedChannelTier: linkedTier,
    worldwideAvailabilityText: avail?.text, worldwidePercentage: avail?.percentage,
    cumulativeAvailability: cumulativeAvail, ingestionSource,
    status: isLinked ? 'LINKED' : 'UNLINKED', stoppedAtStep: isLinked ? undefined : 1,
    stoppedReason: isLinked ? undefined : 'Scheduled for upcoming background highlight search',
    nextCycleEta: sched?.nextCycleEta, nextCycleTimestamp: sched?.nextCycleTimestamp,
  };
}

export function buildDbMatchWaterfall(
  dm: DbFinishedMatch,
  traceRows: WaterfallTraceRow[],
  channelLookup?: ChannelLookupMap,
): MatchWaterfall {
  const title = `${dm.home_team_name} vs ${dm.away_team_name}`;
  const date = dm.utc_date ? dm.utc_date.split('T')[0] : '';
  const outcomeId = dm.highlight_video_id || undefined;
  const isLinked = Boolean(outcomeId);
  const { linkedChannel, ingestionSource } = resolveLinkedMeta(dm, isLinked);
  const linkedTier = isLinked ? resolveChannelTier(linkedChannel, dm.competition_id, dm.home_team_name, dm.away_team_name, channelLookup) : undefined;
  const cumulativeAvail = isLinked ? resolveCumulativeAvailability(dm) : undefined;
  applyAvailabilityCeiling(dm, cumulativeAvail);
  const avail = cumulativeAvail || (isLinked ? resolveWorldwideAvailability(dm.youtube_region_info) : undefined);
  const sched = !isLinked ? computeNextCycleSchedule(dm.utc_date, dm.last_youtube_check) : undefined;
  const traceCycles = traceRows.map((tr) => mapTraceToCycleRun(tr, channelLookup));
  const synthetic = buildFallbackCycle(
    dm, title, date, outcomeId, isLinked, linkedChannel, linkedTier, ingestionSource,
    avail, cumulativeAvail, sched, traceCycles[0], resolveDbMatchTargets(dm, channelLookup),
  );
  const cycles = traceCycles.length === 0 ? [synthetic] : (isLinked && traceCycles[0].status !== 'LINKED') ? [synthetic, ...traceCycles] : traceCycles;
  return {
    matchId: String(dm.id), title, date, timestamp: date ? `${date} Final` : 'Recently',
    homeScore: dm.home_score, awayScore: dm.away_score,
    competitionId: dm.competition_id, competitionName: dm.competition_name,
    status: synthetic.status, step1Channels: synthetic.step1Channels, step2Candidates: synthetic.step2Candidates,
    step3Verdicts: synthetic.step3Verdicts, step4Outcome: synthetic.step4Outcome,
    outcomeVideoId: outcomeId, outcomeVideoUrl: synthetic.outcomeVideoUrl,
    linkedChannelHandle: linkedChannel, linkedChannelTier: linkedTier,
    worldwideAvailabilityText: avail?.text, worldwidePercentage: avail?.percentage,
    cumulativeAvailability: cumulativeAvail, ingestionSource,
    stoppedAtStep: synthetic.stoppedAtStep, stoppedReason: synthetic.stoppedReason,
    nextCycleEta: sched?.nextCycleEta, nextCycleTimestamp: sched?.nextCycleTimestamp,
    cycles,
  };
}
