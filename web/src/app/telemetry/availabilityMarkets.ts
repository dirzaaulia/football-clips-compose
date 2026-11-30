import type { VideoRegionCoverage } from './types';

export const ALL_COUNTRIES_COUNT = 249;

export const TIER1_TARGET_MARKETS = [
  'GB', 'US', 'ID', 'ES', 'DE', 'IT', 'FR', 'BR', 'AR', 'PT', 'NL', 'MX', 'SA', 'JP', 'KR',
];

export const TIER2_TARGET_MARKETS = [
  'TR', 'GR', 'BG', 'KZ', 'PL', 'CZ', 'RO', 'HR', 'RS', 'UA',
  'SE', 'NO', 'DK', 'BE', 'AT', 'CH', 'IN', 'AU', 'NG', 'EG',
  'MA', 'ZA', 'CO', 'CA', 'CL',
];

export const CORE_TARGET_MARKETS = [...TIER1_TARGET_MARKETS, ...TIER2_TARGET_MARKETS];

export interface ParsedRegionInfo {
  status?: string;
  allowed?: string[];
  blocked?: string[];
  watchability_pct?: number;
  sweep_count?: number;
  terminal?: boolean;
  target_market_exhausted?: boolean;
}

export function parseRegionObj(raw: unknown): ParsedRegionInfo | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as ParsedRegionInfo;
    } catch {
      return null;
    }
  }
  return raw as ParsedRegionInfo;
}

function isCountryAllowedByVideo(v: VideoRegionCoverage, code: string): boolean {
  const upper = code.toUpperCase();
  if (v.allowedCountries && v.allowedCountries.length > 0) return v.allowedCountries.includes(upper);
  if (v.blockedCountries && v.blockedCountries.length > 0) return !v.blockedCountries.includes(upper);
  return v.percentage >= 99;
}

export function computeUnionAllowedCount(breakdowns: VideoRegionCoverage[]): number {
  if (breakdowns.length === 0) return 0;
  if (breakdowns.some((b) => b.allowedCount >= ALL_COUNTRIES_COUNT)) return ALL_COUNTRIES_COUNT;
  if (breakdowns.length === 1) return breakdowns[0].allowedCount;

  const [primary, backup] = breakdowns;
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
