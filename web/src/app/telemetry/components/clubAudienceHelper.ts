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

type DeviceMeta = { userId?: string; platform?: string; lastSeen?: string };
type AudienceDevices = NonNullable<AudiencePayload['devices']>;

interface DeviceFollowState {
  deviceClubs: Map<string, Set<string>>;
  deviceMeta: Map<string, DeviceMeta>;
  eventNames: Map<string, string>;
}

function indexBy<T>(items: T[], keyOf: (item: T) => string | null | undefined): Map<string, T> {
  const out = new Map<string, T>();
  for (const item of items) {
    const key = keyOf(item);
    if (key) out.set(key, item);
  }
  return out;
}

function collectFromAudience(devices: [string, AudienceDevices[string]][], state: DeviceFollowState): void {
  for (const [devId, dev] of devices) {
    const set = new Set<string>();
    for (const cid of dev.favorite_clubs || []) set.add(String(cid));
    if (set.size > 0) state.deviceClubs.set(devId, set);
    state.deviceMeta.set(devId, { userId: dev.user_id || undefined, platform: dev.platform, lastSeen: dev.last_active });
  }
}

function applyFavoriteEvent(ev: UserAnalyticsEvent, slugToId: Map<string, string>, state: DeviceFollowState): void {
  const devId = ev.device_id || ev.user_id || `ev_${ev.id}`;
  const rawKey = String(ev.payload?.club_id || ev.payload?.club || ev.payload?.club_name || '').trim();
  if (!rawKey) return;
  const rawClub = slugToId.get(slugifyClub(rawKey)) || rawKey;
  if (ev.payload?.club_name) state.eventNames.set(rawClub, String(ev.payload.club_name));
  const action = String(ev.payload?.action || '').toLowerCase();
  const set = state.deviceClubs.get(devId) || new Set<string>();
  if (action === 'unfollow' || action === 'remove') set.delete(rawClub);
  else set.add(rawClub);
  state.deviceClubs.set(devId, set);

  const prev = state.deviceMeta.get(devId);
  state.deviceMeta.set(devId, {
    userId: ev.user_id || prev?.userId,
    platform: ev.platform || prev?.platform,
    lastSeen: ev.created_at > (prev?.lastSeen || '') ? ev.created_at : prev?.lastSeen,
  });
}

function replayFavoriteEvents(events: UserAnalyticsEvent[], slugToId: Map<string, string>, state: DeviceFollowState): void {
  const chronological = events
    .filter((e) => e.event_name === 'club_favorite' || e.event_name === 'favorite_club_toggle')
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  for (const ev of chronological) applyFavoriteEvent(ev, slugToId, state);
}

interface FollowerIndex {
  followersMap: Map<string, ClubSubscriberDevice[]>;
  followersByClubId: Map<number, Set<string>>;
  activeDeviceIds: Set<string>;
  activeUserIds: Set<string>;
}

function addFollower(index: FollowerIndex, key: string, devId: string, subscriber: ClubSubscriberDevice): void {
  const list = index.followersMap.get(key) || [];
  list.push(subscriber);
  index.followersMap.set(key, list);
  const numId = Number(key);
  if (Number.isFinite(numId) && numId > 0) {
    const idSet = index.followersByClubId.get(numId) || new Set<string>();
    idSet.add(devId);
    index.followersByClubId.set(numId, idSet);
  }
}

function buildFollowerIndex(
  state: DeviceFollowState,
  sessionByDevice: Map<string, AppSessionItem>,
  profileById: Map<string, ProfileRow>,
  devices: AudienceDevices | undefined,
): FollowerIndex {
  const index: FollowerIndex = {
    followersMap: new Map(),
    followersByClubId: new Map(),
    activeDeviceIds: new Set(),
    activeUserIds: new Set(),
  };
  for (const [devId, set] of state.deviceClubs.entries()) {
    if (set.size === 0) continue;
    index.activeDeviceIds.add(devId);
    const meta = state.deviceMeta.get(devId);
    if (meta?.userId) index.activeUserIds.add(meta.userId);
    const profile = meta?.userId ? profileById.get(meta.userId) : undefined;
    const subscriber = buildDeviceProfile(
      devId, sessionByDevice.get(devId), devices?.[devId], meta?.userId, profile, meta?.platform, meta?.lastSeen,
    );
    for (const key of set) addFollower(index, key, devId, subscriber);
  }
  return index;
}

function countPlatforms(deviceIds: Set<string>, sessionByDevice: Map<string, AppSessionItem>, deviceMeta: Map<string, DeviceMeta>) {
  let androidDevices = 0;
  let webDevices = 0;
  for (const devId of deviceIds) {
    const plat = (sessionByDevice.get(devId)?.platform || deviceMeta.get(devId)?.platform || 'android').toLowerCase();
    if (plat === 'web') webDevices += 1;
    else androidDevices += 1;
  }
  return { androidDevices, webDevices };
}

function toClubPopularity(
  key: string,
  followers: ClubSubscriberDevice[],
  audiencePayload: AudiencePayload | null | undefined,
  clubNamesById: Record<number, ClubNameEntry> | undefined,
  eventNames: Map<string, string>,
): ClubPopularity {
  const numericId = Number(key);
  const isNumeric = Number.isFinite(numericId) && numericId > 0;
  const club = isNumeric ? clubNamesById?.[numericId] : undefined;
  const sortedFollowers = [...followers].sort((a, b) => (b.lastActive || '').localeCompare(a.lastActive || ''));
  return {
    key,
    clubId: isNumeric ? numericId : undefined,
    name: club?.name || eventNames.get(key) || (isNumeric ? `Club #${numericId}` : key),
    crestUrl: club?.crestUrl,
    count: sortedFollowers.length,
    android: sortedFollowers.filter((f) => f.platform === 'android').length,
    web: sortedFollowers.filter((f) => f.platform === 'web').length,
    lastFollowed: audiencePayload?.clubs?.[key]?.last_followed || sortedFollowers[0]?.lastActive,
    followers: sortedFollowers,
  };
}

export function buildClubAudienceSummary(
  audiencePayload: AudiencePayload | null | undefined,
  analyticsEvents: UserAnalyticsEvent[],
  clubNamesById: Record<number, ClubNameEntry> | undefined,
  appSessions: AppSessionItem[],
  profiles: ProfileRow[],
): ClubAudienceSummary {
  const sessionByDevice = indexBy(appSessions, (s) => s.device_id);
  const profileById = indexBy(profiles, (p) => p.id);
  const slugToId = new Map<string, string>();
  for (const [id, c] of Object.entries(clubNamesById || {})) slugToId.set(slugifyClub(c.name), id);

  const state: DeviceFollowState = { deviceClubs: new Map(), deviceMeta: new Map(), eventNames: new Map() };
  const followedDevices = Object.entries(audiencePayload?.devices || {});
  collectFromAudience(followedDevices, state);
  if (followedDevices.length === 0) replayFavoriteEvents(analyticsEvents, slugToId, state);

  const index = buildFollowerIndex(state, sessionByDevice, profileById, audiencePayload?.devices);
  const { androidDevices, webDevices } = countPlatforms(index.activeDeviceIds, sessionByDevice, state.deviceMeta);
  const topClubs = Array.from(index.followersMap.entries())
    .map(([key, followers]) => toClubPopularity(key, followers, audiencePayload, clubNamesById, state.eventNames))
    .sort((a, b) => b.count - a.count);

  return {
    totalDevices: index.activeDeviceIds.size,
    androidDevices,
    webDevices,
    totalUsers: index.activeUserIds.size,
    topClubs,
    followersByClubId: index.followersByClubId,
  };
}
