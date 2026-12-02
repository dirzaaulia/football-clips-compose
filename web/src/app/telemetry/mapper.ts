import { DbFinishedMatch, MatchWaterfall, TelemetryEvent } from './types';
import { ChannelLookupMap } from './mapperHelper';
import { WaterfallTraceRow } from './waterfallTraceHelper';
import { buildDbMatchWaterfall } from './dbMatchWaterfallHelper';
import { buildWaterfallFromMatchGroup, indexTelemetryWaterfallInputs } from './mapperWaterfallHelper';

export function buildMatchWaterfalls(
  events: TelemetryEvent[],
  dbMatches: DbFinishedMatch[] = [],
  channelLookup?: ChannelLookupMap,
  waterfallTraces: WaterfallTraceRow[] = [],
): MatchWaterfall[] {
  const indexes = indexTelemetryWaterfallInputs(events, dbMatches, waterfallTraces);
  const results: MatchWaterfall[] = [];

  for (const [key, rawEvList] of indexes.matchMap.entries()) {
    const built = buildWaterfallFromMatchGroup(key, rawEvList, indexes, channelLookup);
    if (built) results.push(built);
  }

  for (const dm of dbMatches) {
    if (dm.status !== 'FINISHED') continue;
    if (dm.utc_date && new Date(dm.utc_date).getTime() > Date.now()) continue;
    const idStr = String(dm.id);
    if (indexes.matchMap.has(idStr)) continue;
    results.push(buildDbMatchWaterfall(dm, indexes.traceMap.get(idStr) || [], channelLookup));
  }

  return results;
}
