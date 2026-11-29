import { CumulativeAvailability, DbFinishedMatch, VideoRegionCoverage } from './types';

const ALL_COUNTRIES_COUNT = 249;

export const TIER1_TARGET_MARKETS = [
  'GB', 'US', 'ID', 'ES', 'DE', 'IT', 'FR', 'BR', 'AR', 'PT', 'NL', 'MX', 'SA', 'JP', 'KR',
];

export const TIER2_TARGET_MARKETS = [
  'TR', 'GR', 'BG', 'KZ', 'PL', 'CZ', 'RO', 'HR', 'RS', 'UA',
  'SE', 'NO', 'DK', 'BE', 'AT', 'CH', 'IN', 'AU', 'NG', 'EG',
  'MA', 'ZA', 'CO', 'CA', 'CL',
];

export const CORE_TARGET_MARKETS = [...TIER1_TARGET_MARKETS, ...TIER2_TARGET_MARKETS];

function parseRegionObj(raw: any) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

export function resolveNextCheckEta(
  lastCheckStr?: string | null,
  utcDateStr?: string | null,
): { eta: string; timestamp: string } {
  if (!lastCheckStr) return { eta: 'Immediate', timestamp: 'Due Now' };
  const lastCheck = new Date(lastCheckStr).getTime();
  const now = Date.now();
  const minutesSinceLastCheck = (now - lastCheck) / 60000;

  const matchTime = utcDateStr ? new Date(utcDateStr).getTime() : now;
  const hoursSinceMatch = (now - matchTime) / 3600000;

  let cooldownMin = 45;
  let tierName = 'Tier 0 (<6h)';
  if (hoursSinceMatch >= 72) {
    cooldownMin = 720;
    tierName = 'Tier 1c (>72h)';
  } else if (hoursSinceMatch >= 24) {
    cooldownMin = 360;
    tierName = 'Tier 1b (24-72h)';
  } else if (hoursSinceMatch >= 6) {
    cooldownMin = 120;
    tierName = 'Tier 1a (6-24h)';
  }

  if (minutesSinceLastCheck >= cooldownMin) {
    return { eta: `Due now (${tierName})`, timestamp: 'Scheduled for current sweep' };
  }

  const remMin = Math.round(cooldownMin - minutesSinceLastCheck);
  const nextDt = new Date(lastCheck + cooldownMin * 60000);
  const eta = remMin < 60 ? `in ${remMin}m (${tierName})` : `in ${Math.floor(remMin / 60)}h ${remMin % 60}m (${tierName})`;
  const timestamp = nextDt.toUTCString().replace('GMT', 'UTC');
  return { eta, timestamp };
}

function isCountryAllowedByVideo(v: VideoRegionCoverage, code: string): boolean {
  const upper = code.toUpperCase();
  if (v.allowedCountries && v.allowedCountries.length > 0) {
    return v.allowedCountries.includes(upper);
  }
  if (v.blockedCountries && v.blockedCountries.length > 0) {
    return !v.blockedCountries.includes(upper);
  }
  return v.percentage >= 99;
}

function computeUnionAllowedCount(breakdowns: VideoRegionCoverage[]): number {
  if (breakdowns.length === 0) return 0;
  if (breakdowns.some((b) => b.allowedCount >= ALL_COUNTRIES_COUNT)) return ALL_COUNTRIES_COUNT;
  if (breakdowns.length === 1) return breakdowns[0].allowedCount;

  const primary = breakdowns[0];
  const backup = breakdowns[1];

  if (primary.blockedCountries && primary.blockedCountries.length > 0) {
    let stillBlocked = 0;
    for (const code of primary.blockedCountries) {
      if (!isCountryAllowedByVideo(backup, code)) stillBlocked++;
    }
    return Math.max(0, ALL_COUNTRIES_COUNT - stillBlocked);
  }

  if (primary.allowedCountries?.length && backup.allowedCountries?.length) {
    const union = new Set([...primary.allowedCountries, ...backup.allowedCountries]);
    return Math.min(ALL_COUNTRIES_COUNT, union.size);
  }

  return Math.max(...breakdowns.map((b) => b.allowedCount));
}

export function resolveCumulativeAvailability(dm?: DbFinishedMatch): CumulativeAvailability {
  if (!dm) {
    return {
      text: '249/249 countries (100% Worldwide)',
      percentage: 100,
      totalAllowedCount: ALL_COUNTRIES_COUNT,
      totalCountriesCount: ALL_COUNTRIES_COUNT,
      targetMarketsStatus: 'ALL_COVERED',
      coveredTargetMarkets: [...CORE_TARGET_MARKETS],
      missingTargetMarkets: [],
      videoBreakdowns: [],
    };
  }

  const breakdowns: VideoRegionCoverage[] = [];
  const cumulativeAllowed = new Set<string>();
  let hasUniversalVideo = false;

  const addVideoCoverage = (
    videoId: string,
    role: 'PRIMARY' | 'BACKUP',
    regionRaw: any,
    channelHandle?: string,
    source?: string,
  ) => {
    if (!videoId) return;
    const region = parseRegionObj(regionRaw);
    let allowedCount = ALL_COUNTRIES_COUNT;
    let blockedCount = 0;
    let allowedCountries: string[] | undefined;
    let blockedCountries: string[] | undefined;
    const coveredMarkets: string[] = [];

    if (!region) {
      hasUniversalVideo = true;
      coveredMarkets.push(...CORE_TARGET_MARKETS);
      for (const m of CORE_TARGET_MARKETS) cumulativeAllowed.add(m);
    } else if (region.status === 'UNAVAILABLE') {
      allowedCount = 0;
      blockedCount = ALL_COUNTRIES_COUNT;
    } else if (Array.isArray(region.allowed) && region.allowed.length > 0) {
      const allowedList: string[] = region.allowed.map((c: string) => c.toUpperCase());
      allowedCountries = allowedList;
      const allowedSet = new Set(allowedList);
      allowedCount = allowedList.length;
      blockedCount = Math.max(0, ALL_COUNTRIES_COUNT - allowedCount);
      for (const m of CORE_TARGET_MARKETS) {
        if (allowedSet.has(m)) {
          coveredMarkets.push(m);
          cumulativeAllowed.add(m);
        }
      }
    } else if (Array.isArray(region.blocked) && region.blocked.length > 0) {
      const blockedList: string[] = region.blocked.map((c: string) => c.toUpperCase());
      blockedCountries = blockedList;
      const blockedSet = new Set(blockedList);
      blockedCount = blockedList.length;
      allowedCount = Math.max(0, ALL_COUNTRIES_COUNT - blockedCount);
      for (const m of CORE_TARGET_MARKETS) {
        if (!blockedSet.has(m)) {
          coveredMarkets.push(m);
          cumulativeAllowed.add(m);
        }
      }
    } else if (typeof region.watchability_pct === 'number' && region.watchability_pct > 0 && region.watchability_pct < 99.5) {
      allowedCount = Math.round((region.watchability_pct / 100) * ALL_COUNTRIES_COUNT);
      blockedCount = Math.max(0, ALL_COUNTRIES_COUNT - allowedCount);
      if (region.watchability_pct >= 95) {
        coveredMarkets.push(...CORE_TARGET_MARKETS);
        for (const m of CORE_TARGET_MARKETS) cumulativeAllowed.add(m);
      }
    } else {
      hasUniversalVideo = true;
      coveredMarkets.push(...CORE_TARGET_MARKETS);
      for (const m of CORE_TARGET_MARKETS) cumulativeAllowed.add(m);
    }

    const pct = Math.min(100, Math.round((allowedCount / ALL_COUNTRIES_COUNT) * 100));
    breakdowns.push({
      videoId,
      role,
      channelHandle,
      source,
      allowedCount,
      blockedCount,
      percentage: pct,
      targetMarketsCovered: coveredMarkets,
      allowedCountries,
      blockedCountries,
    });
  };

  const hvList = Array.isArray(dm.highlight_videos) ? dm.highlight_videos : [];

  if (dm.highlight_video_id) {
    const primaryMeta = hvList.find((hv: any) => (hv.video_id || hv.videoId) === dm.highlight_video_id) || hvList[0];
    addVideoCoverage(
      dm.highlight_video_id,
      'PRIMARY',
      dm.youtube_region_info,
      primaryMeta?.channel_handle || primaryMeta?.channel_name || primaryMeta?.channel,
      primaryMeta?.source,
    );
  }

  if (dm.backup_highlight_video_id && dm.backup_highlight_video_id !== dm.highlight_video_id) {
    const backupMeta = hvList.find((hv: any) => (hv.video_id || hv.videoId) === dm.backup_highlight_video_id) || hvList[1];
    addVideoCoverage(
      dm.backup_highlight_video_id,
      'BACKUP',
      dm.backup_youtube_region_info || backupMeta?.youtube_region_info,
      backupMeta?.channel_handle || backupMeta?.channel_name || backupMeta?.channel,
      backupMeta?.source,
    );
  }

  for (const hv of hvList) {
    const vId = hv.video_id || hv.videoId;
    if (vId && !breakdowns.some((b) => b.videoId === vId)) {
      addVideoCoverage(
        vId,
        'BACKUP',
        hv.youtube_region_info || hv.region_info,
        hv.channel_handle || hv.channel_name || hv.channel,
        hv.source,
      );
    }
  }

  const totalAllowedCount = computeUnionAllowedCount(breakdowns);
  if (breakdowns.length >= 2) {
    breakdowns[1].newlyUnlockedCount = Math.max(0, totalAllowedCount - breakdowns[0].allowedCount);
  }

  const coveredMarkets = hasUniversalVideo || totalAllowedCount >= ALL_COUNTRIES_COUNT
    ? [...CORE_TARGET_MARKETS]
    : CORE_TARGET_MARKETS.filter((m) => cumulativeAllowed.has(m));
  const missingMarkets = CORE_TARGET_MARKETS.filter((m) => !coveredMarkets.includes(m));

  const regObj = parseRegionObj(dm.youtube_region_info) || {};
  const sweepCount = typeof regObj.sweep_count === 'number' ? regObj.sweep_count : 0;
  const isTerminal = Boolean(regObj.terminal || regObj.target_market_exhausted);
  const isExhausted = isTerminal || sweepCount >= 15;

  let nextCheckEta: string | undefined;
  let nextCheckTimestamp: string | undefined;
  if (totalAllowedCount < ALL_COUNTRIES_COUNT && !isExhausted) {
    const nextInfo = resolveNextCheckEta(dm.last_youtube_check, dm.utc_date);
    nextCheckEta = nextInfo.eta;
    nextCheckTimestamp = nextInfo.timestamp;
  }

  if (breakdowns.length === 0) {
    return {
      text: 'Availability Pending Search',
      percentage: 0,
      totalAllowedCount: 0,
      totalCountriesCount: ALL_COUNTRIES_COUNT,
      targetMarketsStatus: isExhausted ? 'EXHAUSTED' : 'PARTIAL',
      coveredTargetMarkets: [],
      missingTargetMarkets: [...CORE_TARGET_MARKETS],
      videoBreakdowns: [],
      nextCheckEta,
      nextCheckTimestamp,
      isExhausted,
      sweepCount,
    };
  }

  const finalPct = Math.min(100, Math.round((totalAllowedCount / ALL_COUNTRIES_COUNT) * 100));
  const isAllCovered = totalAllowedCount >= ALL_COUNTRIES_COUNT || (missingMarkets.length === 0 && finalPct >= 99);
  const status: CumulativeAvailability['targetMarketsStatus'] =
    isAllCovered ? 'ALL_COVERED' : isExhausted ? 'EXHAUSTED' : 'PARTIAL';

  const text = isAllCovered
    ? `${totalAllowedCount}/${ALL_COUNTRIES_COUNT} countries (${finalPct}% Worldwide)`
    : `${totalAllowedCount}/${ALL_COUNTRIES_COUNT} countries (${finalPct}% Total)${missingMarkets.length > 0 ? ` · Missing: ${missingMarkets.slice(0, 6).join(', ')}` : ''}`;

  return {
    text,
    percentage: finalPct,
    totalAllowedCount,
    totalCountriesCount: ALL_COUNTRIES_COUNT,
    targetMarketsStatus: status,
    coveredTargetMarkets: coveredMarkets,
    missingTargetMarkets: missingMarkets,
    videoBreakdowns: breakdowns,
    nextCheckEta,
    nextCheckTimestamp,
    isExhausted,
    sweepCount,
  };
}
