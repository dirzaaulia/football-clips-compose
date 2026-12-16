import type { QuotaStatus } from '../types';

const WIB = 'Asia/Jakarta';

export function resetInstant(quota: QuotaStatus | undefined, now: number): number | null {
  if (quota?.resets_at) {
    const t = Date.parse(quota.resets_at);
    if (Number.isFinite(t)) return t;
  }
  return quota && Number.isFinite(quota.hours_until_reset) ? now + quota.hours_until_reset * 3_600_000 : null;
}

export function formatWibClock(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-GB', { timeZone: WIB, hour: '2-digit', minute: '2-digit' });
}

export function formatCountdown(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

export function minutesSince(iso: string | undefined, now: number): number | null {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.max(0, Math.round((now - t) / 60_000)) : null;
}
