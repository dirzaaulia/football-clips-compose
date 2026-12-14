'use client';

import React, { useState, useMemo } from 'react';
import { AppSessionItem, NotificationItem, NotificationsPayload, AudiencePayload, UserAnalyticsEvent } from '../types';
import { ClubNameEntry } from '../mapperHelper';
import { NotificationAlertCard } from './NotificationAlertCard';
import { ClubAudienceGrid } from './ClubAudienceGrid';
import { ClubSubscribersModal } from './ClubSubscribersModal';
import { FcmDeliveryHealth } from './FcmDeliveryHealth';
import { FcmDeliveryDay, ProfileRow } from '../fcmLiveData';
import { buildClubAudienceSummary } from './clubAudienceHelper';

interface NotificationsPipelineViewProps {
  notificationsPayload?: NotificationsPayload | null;
  audiencePayload?: AudiencePayload | null;
  clubNamesById?: Record<number, ClubNameEntry>;
  analyticsEvents?: UserAnalyticsEvent[];
  appSessions?: AppSessionItem[];
  profiles?: ProfileRow[];
  deliveryDays?: FcmDeliveryDay[];
}

type AudienceSummary = ReturnType<typeof buildClubAudienceSummary>;
const NOTIFICATION_FILTERS = ['ALL', 'GOAL', 'KICKOFF', 'HIGHLIGHT', 'FULLTIME', 'UPCOMING'];
const FILTER_EVENT_TYPES: Record<string, string[]> = {
  GOAL: ['GOAL', 'SCORE'],
  KICKOFF: ['KICKOFF'],
  HIGHLIGHT: ['HIGHLIGHT_READY', 'HIGHLIGHT'],
  FULLTIME: ['FULL_TIME', 'FULLTIME'],
  UPCOMING: ['UPCOMING'],
};

const eventTypeOf = (n: NotificationItem) => (n.event_type || '').toUpperCase();

function isPlaceholderNotification(n: NotificationItem): boolean {
  const title = n.title || '';
  return title.includes('Home vs Away') || title.includes('Home Team') || title.toLowerCase().includes('dummy');
}

function withAudienceFallback(n: NotificationItem, followersByClubId: AudienceSummary['followersByClubId']): NotificationItem {
  if ((n.audience?.total_devices ?? 0) > 0) return n;
  const devs = new Set<string>();
  for (const cid of n.club_ids || []) {
    followersByClubId.get(cid)?.forEach((d) => devs.add(d));
  }
  return { ...n, audience: { ...n.audience, total_devices: devs.size } };
}

function matchesFilter(n: NotificationItem, filterType: string): boolean {
  const allowed = FILTER_EVENT_TYPES[filterType];
  return !allowed || allowed.includes(eventTypeOf(n));
}

function summarizeNotifications(items: NotificationItem[]) {
  const count = (filter: string) => items.filter((n) => matchesFilter(n, filter)).length;
  return { total: items.length, goals: count('GOAL'), kickoffs: count('KICKOFF'), highlights: count('HIGHLIGHT') };
}

function useCopyNotification() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = (notif: NotificationItem) => {
    void navigator.clipboard.writeText(JSON.stringify(notif, null, 2));
    setCopiedId(notif.id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  return { copiedId, copy };
}

export function NotificationsPipelineView({
  notificationsPayload,
  audiencePayload,
  clubNamesById,
  analyticsEvents = [],
  appSessions = [],
  profiles = [],
  deliveryDays = [],
}: NotificationsPipelineViewProps) {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [selectedClubKey, setSelectedClubKey] = useState<string | null>(null);
  const { copiedId, copy } = useCopyNotification();

  const audienceStats = useMemo(
    () => buildClubAudienceSummary(audiencePayload, analyticsEvents, clubNamesById, appSessions, profiles),
    [audiencePayload, analyticsEvents, clubNamesById, appSessions, profiles],
  );
  const selectedClub = audienceStats.topClubs.find((c) => c.key === selectedClubKey) ?? null;
  const realNotifications = useMemo(
    () => (notificationsPayload?.notifications || [])
      .filter((n) => !isPlaceholderNotification(n))
      .map((n) => withAudienceFallback(n, audienceStats.followersByClubId)),
    [notificationsPayload, audienceStats.followersByClubId],
  );
  const metrics = useMemo(() => summarizeNotifications(realNotifications), [realNotifications]);
  const filtered = realNotifications.filter((n) => matchesFilter(n, filterType));

  return (
    <div className="space-y-5">
      <NotificationKpis stats={audienceStats} metrics={metrics} />
      <FcmDeliveryHealth
        days={deliveryDays}
        rawTotal={notificationsPayload?.raw_total ?? 0}
        rawOk={notificationsPayload?.raw_ok ?? 0}
        rawFailed={notificationsPayload?.raw_failed ?? 0}
      />
      {audienceStats.topClubs.length > 0 && (
        <ClubAudienceGrid clubs={audienceStats.topClubs} onSelectClub={(club) => setSelectedClubKey(club.key)} />
      )}
      <NotificationFilterBar active={filterType} onChange={setFilterType} />
      <NotificationList items={filtered} clubNamesById={clubNamesById} copiedId={copiedId} onCopy={copy} />
      <ClubSubscribersModal club={selectedClub} onClose={() => setSelectedClubKey(null)} />
    </div>
  );
}

function NotificationKpis({ stats, metrics }: { stats: AudienceSummary; metrics: ReturnType<typeof summarizeNotifications> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <div className="bg-[#121316] border border-white/10 rounded-2xl p-4">
        <p className="text-xs font-tech text-white/60 uppercase tracking-wider">Registered Devices</p>
        <div className="flex items-baseline gap-2 mt-1">
          <p className="text-xl font-bold font-tech text-[#38BDF8]">{stats.totalDevices}</p>
          <span className="text-xs font-tech text-white/55">({stats.androidDevices} Android · {stats.webDevices} Web)</span>
        </div>
      </div>
      <div className="bg-[#121316] border border-white/10 rounded-2xl p-4">
        <p className="text-xs font-tech text-white/60 uppercase tracking-wider">Favorited Clubs</p>
        <p className="text-xl font-bold font-tech text-[#DFFF00] mt-1">{stats.topClubs.length} Active</p>
      </div>
      <div className="bg-[#121316] border border-white/10 rounded-2xl p-4">
        <p className="text-xs font-tech text-white/60 uppercase tracking-wider">Goal Alerts</p>
        <p className="text-xl font-bold font-tech text-emerald-400 mt-1">{metrics.goals}</p>
      </div>
      <div className="bg-[#121316] border border-white/10 rounded-2xl p-4">
        <p className="text-xs font-tech text-white/60 uppercase tracking-wider">Match Events</p>
        <p className="text-xl font-bold font-tech text-white mt-1">{metrics.total}</p>
      </div>
    </div>
  );
}

function NotificationFilterBar({ active, onChange }: { active: string; onChange: (filter: string) => void }) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {NOTIFICATION_FILTERS.map((ft) => (
        <button
          key={ft}
          onClick={() => onChange(ft)}
          className={`px-3 py-1.5 rounded-lg text-xs font-tech font-semibold transition shrink-0 cursor-pointer ${
            active === ft
              ? 'bg-[#DFFF00] text-[#0A0A0C]'
              : 'bg-[#121316] text-white/70 hover:text-white hover:bg-white/10 border border-white/10'
          }`}
        >
          {ft}
        </button>
      ))}
    </div>
  );
}

interface NotificationListProps {
  items: NotificationItem[];
  clubNamesById: NotificationsPipelineViewProps['clubNamesById'];
  copiedId: string | null;
  onCopy: (notif: NotificationItem) => void;
}

function NotificationList({ items, clubNamesById, copiedId, onCopy }: NotificationListProps) {
  return (
    <div className="space-y-2">
      {items.length === 0 ? (
        <div className="p-12 text-center text-white/45 font-mono text-sm bg-[#121316]/40 rounded-xl border border-white/10">
          No FCM notifications dispatched yet. Real notifications will appear here when subscribed club match events trigger for registered devices.
        </div>
      ) : (
        items.map((notif) => (
          <NotificationAlertCard
            key={notif.id}
            notif={notif}
            clubNamesById={clubNamesById}
            copied={copiedId === notif.id}
            onCopy={onCopy}
          />
        ))
      )}
    </div>
  );
}
