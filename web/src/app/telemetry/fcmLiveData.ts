import { adminReadTable } from '@/lib/api-gateway';
import { AudienceDevice, AudiencePayload, NotificationItem, NotificationsPayload } from './types';

interface DispatchRow {
  id: number;
  created_at: string;
  event_type: string;
  topic: string;
  title: string;
  body: string;
  match_id: number | null;
  club_id: number | null;
  ok: boolean;
  error: string | null;
}

interface FollowRow {
  device_id: string;
  club_id: number;
  platform: string | null;
  app_version: string | null;
  updated_at: string;
}

export interface FcmDeliveryDay {
  day: string;
  accepted: number;
  delivered_pct: number | null;
  delayed_pct: number | null;
  dropped_pct: number | null;
}

export interface ProfileRow {
  id: string;
  email: string | null;
  display_name: string | null;
}

export interface FcmLiveData {
  notifications: NotificationsPayload;
  audience: AudiencePayload;
  delivery: FcmDeliveryDay[];
  profiles: ProfileRow[];
}

const GROUP_WINDOW_MS = 120_000;

function buildAudience(follows: FollowRow[]): AudiencePayload {
  const devices: Record<string, AudienceDevice> = {};
  const clubs: NonNullable<AudiencePayload['clubs']> = {};
  for (const f of follows) {
    const dev = (devices[f.device_id] ||= {
      device_id: f.device_id, user_id: '', platform: f.platform || 'android', device_name: '',
      app_version: f.app_version || '', last_active: f.updated_at, favorite_clubs: [],
    });
    dev.favorite_clubs.push(f.club_id);
    if (f.updated_at > dev.last_active) dev.last_active = f.updated_at;
    const club = (clubs[String(f.club_id)] ||= {
      club_id: f.club_id, total_devices: 0, distinct_users: 0, platform_breakdown: {}, last_followed: f.updated_at,
    });
    club.total_devices += 1;
    const plat = f.platform === 'web' ? 'web' : 'android';
    club.platform_breakdown![plat] = (club.platform_breakdown![plat] || 0) + 1;
    if (f.updated_at > (club.last_followed || '')) club.last_followed = f.updated_at;
  }
  const total = Object.keys(devices).length;
  return { updated_at: new Date().toISOString(), total_registered_users: 0, total_registered_devices: total, clubs, devices };
}

function groupDispatches(rows: DispatchRow[], follows: FollowRow[]): NotificationItem[] {
  const followers = new Map<number, Set<string>>();
  for (const f of follows) {
    if (!followers.has(f.club_id)) followers.set(f.club_id, new Set());
    followers.get(f.club_id)!.add(f.device_id);
  }
  const groups: NotificationItem[] = [];
  const index = new Map<string, NotificationItem>();
  for (const r of rows) {
    const key = `${r.match_id}|${r.event_type}|${r.title}|${r.body}`;
    const existing = index.get(key);
    const near = existing && Math.abs(new Date(existing.timestamp).getTime() - new Date(r.created_at).getTime()) < GROUP_WINDOW_MS;
    const target = near ? existing! : newItem(r);
    if (!near) { groups.push(target); index.set(key, target); }
    if (r.club_id && !target.club_ids.includes(r.club_id)) target.club_ids.push(r.club_id);
    if (!r.ok) { target.ok = false; target.error = r.error || 'FCM send failed'; }
  }
  for (const g of groups) {
    const devs = new Set<string>();
    for (const id of g.club_ids) followers.get(id)?.forEach((d) => devs.add(d));
    g.audience = { total_devices: devs.size };
  }
  return groups;
}

function newItem(r: DispatchRow): NotificationItem {
  const cleanTitle = r.title.replace(/^(Highlights Ready|Official Highlights):\s*/i, '');
  const [home, away] = cleanTitle.split(' vs ');
  return {
    id: `fcm_${r.id}`, timestamp: r.created_at, event_type: (r.event_type || 'ALERT').toUpperCase(), title: r.title, body: r.body,
    match_id: r.match_id ? String(r.match_id) : '', home_team: home || '', away_team: away || '', club_ids: [],
    channel_id: 'fc_channel_live_scores', ok: true,
  };
}

export async function fetchFcmLiveData(): Promise<FcmLiveData> {
  try {
    const [dispatchRows, followRows, deliveryRows, profileRows] = await Promise.all([
      adminReadTable<DispatchRow>('fcm_dispatch_log', 600),
      adminReadTable<FollowRow>('device_club_follows', 1000),
      adminReadTable<FcmDeliveryDay>('fcm_delivery_daily', 7),
      adminReadTable<ProfileRow>('profiles', 500).catch(() => []),
    ]);
    const items = groupDispatches(dispatchRows, followRows);
    const rawTotal = dispatchRows.length;
    const rawOk = dispatchRows.filter((r) => r.ok).length;
    return {
      notifications: {
        updated_at: new Date().toISOString(),
        count: items.length,
        raw_total: rawTotal,
        raw_ok: rawOk,
        raw_failed: rawTotal - rawOk,
        notifications: items,
      },
      audience: buildAudience(followRows),
      delivery: deliveryRows,
      profiles: profileRows,
    };
  } catch {
    return {
      notifications: { updated_at: new Date().toISOString(), count: 0, notifications: [] },
      audience: { updated_at: new Date().toISOString(), total_registered_users: 0, total_registered_devices: 0, devices: {}, clubs: {} },
      delivery: [],
      profiles: [],
    };
  }
}
