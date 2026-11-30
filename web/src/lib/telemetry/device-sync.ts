'use client';

import { deleteClubFollow, postClubFollow } from '@/lib/api-gateway';

const DEVICE_ID_KEY = 'fc-telemetry-device-id';
const ANON_USER_ID_KEY = 'fc-telemetry-anon-user-id';
const SYNCED_CLUBS_KEY = 'fc-synced-club-ids';

function getOrGenerateId(key: string, prefix: string): string {
  if (typeof window === 'undefined') return `${prefix}_server`;
  let val = localStorage.getItem(key);
  if (!val) {
    val = `${prefix}_${Math.random().toString(36).substring(2, 10)}${Date.now().toString(36)}`;
    try {
      localStorage.setItem(key, val);
    } catch {
      // Ignore storage errors
    }
  }
  return val;
}

export function getWebDeviceId(): string {
  return getOrGenerateId(DEVICE_ID_KEY, 'dev_web');
}

export function getWebUserId(authUserId?: string | null): string {
  if (authUserId) return authUserId;
  return getOrGenerateId(ANON_USER_ID_KEY, 'usr_anon');
}

export function getClientDeviceName(): string {
  if (typeof window === 'undefined') return 'Web Browser';
  const ua = navigator.userAgent;
  let browser = 'Browser';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Safari';
  else if (ua.includes('Firefox/')) browser = 'Firefox';

  let os = 'Web';
  if (ua.includes('Windows NT 10.0')) os = 'Windows 10/11';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('iPhone')) os = 'iPhone';
  else if (ua.includes('iPad')) os = 'iPad';
  else if (ua.includes('Android')) os = 'Android Web';
  else if (ua.includes('Linux')) os = 'Linux';

  return `${browser} on ${os}`;
}

function readPreviousSyncedClubs(): number[] {
  try {
    const raw = localStorage.getItem(SYNCED_CLUBS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export async function syncWebDeviceClubs(
  clubs: number[],
  authUserId?: string | null,
): Promise<void> {
  if (typeof window === 'undefined') return;
  const deviceId = getWebDeviceId();
  const prev = new Set(readPreviousSyncedClubs());
  const next = new Set(clubs.filter((id) => Number.isInteger(id) && id > 0));

  const added = [...next].filter((id) => !prev.has(id));
  const removed = [...prev].filter((id) => !next.has(id));
  if (added.length === 0 && removed.length === 0 && authUserId === undefined) return;

  try {
    await Promise.all([
      ...added.map((clubId) =>
        postClubFollow({
          device_id: deviceId,
          club_id: clubId,
          platform: 'web',
          app_version: '3.0.1',
        }),
      ),
      ...removed.map((clubId) => deleteClubFollow(deviceId, clubId)),
    ]);
    localStorage.setItem(SYNCED_CLUBS_KEY, JSON.stringify([...next]));
  } catch {
    // Non-blocking telemetry sync failure
  }
}
