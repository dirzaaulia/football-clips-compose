import { AppSessionItem, AudiencePayload, UserAnalyticsEvent } from '../types';
import { ClubNameEntry } from '../mapperHelper';
import { ProfileRow } from '../fcmLiveData';

export interface ClubSubscriberDevice {
  deviceId: string;
  deviceName?: string;
  userId?: string;
  displayName?: string;
  email?: string;
  country?: string;
  platform: 'android' | 'web';
  appVersion?: string;
  lastActive?: string;
}

export interface ClubPopularity {
  key: string;
  clubId?: number;
  name: string;
  crestUrl?: string;
  count: number;
  android: number;
  web: number;
  lastFollowed?: string;
  followers: ClubSubscriberDevice[];
}

export interface ClubAudienceSummary {
  totalDevices: number;
  androidDevices: number;
  webDevices: number;
  totalUsers: number;
  topClubs: ClubPopularity[];
  followersByClubId: Map<number, Set<string>>;
}

function slugifyClub(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function buildDeviceProfile(
  deviceId: string,
  session?: AppSessionItem,
  audienceDev?: NonNullable<AudiencePayload['devices']>[string],
  userId?: string,
  profile?: ProfileRow,
  fallbackPlatform?: string,
  fallbackTimestamp?: string,
): ClubSubscriberDevice {
  const platRaw = (session?.platform || audienceDev?.platform || fallbackPlatform || 'android').toLowerCase();
  const platform: 'android' | 'web' = platRaw === 'web' ? 'web' : 'android';
  return {
    deviceId,
    deviceName: session?.device_name || audienceDev?.device_name || undefined,
    userId: userId || audienceDev?.user_id || undefined,
    displayName: profile?.display_name || undefined,
    email: profile?.email || undefined,
    country: session?.country || undefined,
    platform,
    appVersion: session?.app_version || audienceDev?.app_version || undefined,
    lastActive: session?.last_active || audienceDev?.last_active || fallbackTimestamp || session?.created_at,
  };
}

export function buildClubAudienceSummary(
  audiencePayload: AudiencePayload | null | undefined,
  analyticsEvents: UserAnalyticsEvent[],
  clubNamesById: Record<number, ClubNameEntry> | undefined,
  appSessions: AppSessionItem[],
  profiles: ProfileRow[],
): ClubAudienceSummary {
  const sessionByDevice = new Map<string, AppSessionItem>();
  for (const s of appSessions) {
    if (s.device_id) sessionByDevice.set(s.device_id, s);
  }
  const profileById = new Map<string, ProfileRow>();
  for (const p of profiles) {
    if (p.id) profileById.set(p.id, p);
  }

  const slugToId = new Map<string, string>();
  for (const [id, c] of Object.entries(clubNamesById || {})) {
    slugToId.set(slugifyClub(c.name), id);
  }

  const deviceClubs = new Map<string, Set<string>>();
  const deviceMeta = new Map<string, { userId?: string; platform?: string; lastSeen?: string }>();

  for (const [devId, dev] of Object.entries(audiencePayload?.devices || {})) {
    const set = new Set<string>();
    for (const cid of dev.favorite_clubs || []) set.add(String(cid));
    if (set.size > 0) deviceClubs.set(devId, set);
    deviceMeta.set(devId, { userId: dev.user_id || undefined, platform: dev.platform, lastSeen: dev.last_active });
  }

  const eventNames = new Map<string, string>();
  const chronological = [...analyticsEvents]
    .filter((e) => e.event_name === 'club_favorite' || e.event_name === 'favorite_club_toggle')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

  for (const ev of chronological) {
    const devId = ev.device_id || ev.user_id || `ev_${ev.id}`;
    const rawKey = String(ev.payload?.club_id || ev.payload?.club || ev.payload?.club_name || '').trim();
    if (!rawKey) continue;
    const rawClub = slugToId.get(slugifyClub(rawKey)) || rawKey;
    if (ev.payload?.club_name) eventNames.set(rawClub, String(ev.payload.club_name));
    const action = String(ev.payload?.action || '').toLowerCase();
    const set = deviceClubs.get(devId) || new Set<string>();
    if (action === 'unfollow' || action === 'remove') set.delete(rawClub);
    else set.add(rawClub);
    deviceClubs.set(devId, set);

    const prev = deviceMeta.get(devId);
    deviceMeta.set(devId, {
      userId: ev.user_id || prev?.userId,
      platform: ev.platform || prev?.platform,
      lastSeen: ev.created_at > (prev?.lastSeen || '') ? ev.created_at : prev?.lastSeen,
    });
  }

  const followersMap = new Map<string, ClubSubscriberDevice[]>();
  const followersByClubId = new Map<number, Set<string>>();
  const activeDeviceIds = new Set<string>();
  const activeUserIds = new Set<string>();

  for (const [devId, set] of deviceClubs.entries()) {
    if (set.size === 0) continue;
    activeDeviceIds.add(devId);
    const meta = deviceMeta.get(devId);
    if (meta?.userId) activeUserIds.add(meta.userId);
    const profile = meta?.userId ? profileById.get(meta.userId) : undefined;
    const subscriber = buildDeviceProfile(
      devId,
      sessionByDevice.get(devId),
      audiencePayload?.devices?.[devId],
      meta?.userId,
      profile,
      meta?.platform,
      meta?.lastSeen,
    );
    for (const key of set) {
      const list = followersMap.get(key) || [];
      list.push(subscriber);
      followersMap.set(key, list);
      const numId = Number(key);
      if (Number.isFinite(numId) && numId > 0) {
        const idSet = followersByClubId.get(numId) || new Set<string>();
        idSet.add(devId);
        followersByClubId.set(numId, idSet);
      }
    }
  }

  let androidDevices = 0;
  let webDevices = 0;
  for (const devId of activeDeviceIds) {
    const plat = (sessionByDevice.get(devId)?.platform || deviceMeta.get(devId)?.platform || 'android').toLowerCase();
    if (plat === 'web') webDevices += 1;
    else androidDevices += 1;
  }

  const topClubs: ClubPopularity[] = Array.from(followersMap.entries())
    .map(([key, followers]) => {
      const numericId = Number(key);
      const isNumeric = Number.isFinite(numericId) && numericId > 0;
      const club = isNumeric ? clubNamesById?.[numericId] : undefined;
      const stats = audiencePayload?.clubs?.[key];
      const sortedFollowers = [...followers].sort((a, b) =>
        (b.lastActive || '').localeCompare(a.lastActive || ''),
      );
      const androidCount = sortedFollowers.filter((f) => f.platform === 'android').length;
      const webCount = sortedFollowers.filter((f) => f.platform === 'web').length;
      const latestFollow = stats?.last_followed || sortedFollowers[0]?.lastActive;
      return {
        key,
        clubId: isNumeric ? numericId : undefined,
        name: club?.name || eventNames.get(key) || (isNumeric ? `Club #${numericId}` : key),
        crestUrl: club?.crestUrl,
        count: sortedFollowers.length,
        android: stats?.platform_breakdown?.android ?? androidCount,
        web: stats?.platform_breakdown?.web ?? webCount,
        lastFollowed: latestFollow,
        followers: sortedFollowers,
      };
    })
    .sort((a, b) => b.count - a.count);

  const totalDevices = Math.max(audiencePayload?.total_registered_devices || 0, activeDeviceIds.size);
  const totalUsers = Math.max(audiencePayload?.total_registered_users || 0, activeUserIds.size);
  return { totalDevices, androidDevices, webDevices, totalUsers, topClubs, followersByClubId };
}
