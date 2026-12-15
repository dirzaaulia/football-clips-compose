import { adminReadTable } from '@/lib/api-gateway';
import { probeTailscaleAdminGateway } from '@/lib/tailscale-gateway';
import type { TelemetryPayload } from '../types';
import type { WaterfallTraceRow } from '../waterfallTraceHelper';

export interface TelemetryStateRow {
  key: string;
  payload: TelemetryPayload;
}

export interface WorkerEventTraceRow extends WaterfallTraceRow {
  id?: number;
  action?: string;
  level?: string;
  subsystem?: string;
  message?: string;
}

type TelemetryEvent = NonNullable<TelemetryPayload['events']>[number];

/** Reads telemetry_state, retrying once over the Tailscale admin gateway when the primary path fails. */
export async function readTelemetryStateRows(): Promise<TelemetryStateRow[]> {
  try {
    return await adminReadTable<TelemetryStateRow>('telemetry_state', 5);
  } catch (primaryErr: unknown) {
    if (await probeTailscaleAdminGateway()) {
      return adminReadTable<TelemetryStateRow>('telemetry_state', 5);
    }
    throw primaryErr;
  }
}

export function isRateLimitMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return lower.includes('429') || lower.includes('too many') || lower.includes('rate');
}

export function collectEventMatchIds(payload: TelemetryPayload | null): string[] {
  const ids = (payload?.events || []).map((ev) => (ev.match_id ? String(ev.match_id) : '')).filter(Boolean);
  return Array.from(new Set<string>(ids));
}

export function toLogEvents(rows: WorkerEventTraceRow[]): TelemetryEvent[] {
  return rows
    .filter((row) => row.action !== 'WATERFALL_TRACE' && row.message)
    .map((row) => ({
      id: typeof row.id === 'number' ? row.id : undefined,
      pipeline: row.subsystem,
      subsystem: row.subsystem,
      event_text: row.message || '',
      level: row.level || 'INFO',
      timestamp: row.timestamp,
    }) as TelemetryEvent);
}

/** Appends worker log events whose text is not already present; returns null when there is no base payload. */
export function mergeLogEvents(base: TelemetryPayload | null, logEvents: TelemetryEvent[]): TelemetryPayload | null {
  if (!base) return null;
  const existingTexts = new Set((base.events || []).map((e) => e.event_text));
  const merged = [...(base.events || []), ...logEvents.filter((e) => !existingTexts.has(e.event_text))];
  return { ...base, events: merged };
}

export function countLiveMatches(events: TelemetryEvent[] | undefined): number {
  const liveSet = new Set<string>();
  for (const ev of events || []) {
    if (ev.attributes?.status && ['IN_PLAY', 'PAUSED', 'LIVE'].includes(String(ev.attributes.status))) {
      const id = String(ev.match_id || ev.attributes.id || '');
      if (id) liveSet.add(id);
    }
  }
  return liveSet.size;
}
