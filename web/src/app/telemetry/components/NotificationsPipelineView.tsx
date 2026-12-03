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
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedClubKey, setSelectedClubKey] = useState<string | null>(null);

  const audienceStats = useMemo(
    () => buildClubAudienceSummary(audiencePayload, analyticsEvents, clubNamesById, appSessions, profiles),
    [audiencePayload, analyticsEvents, clubNamesById, appSessions, profiles],
  );

  const selectedClub = useMemo(
    () => audienceStats.topClubs.find((c) => c.key === selectedClubKey) ?? null,
    [audienceStats.topClubs, selectedClubKey],
  );

  const realNotifications = useMemo(() => {
    const raw = notificationsPayload?.notifications || [];
    return raw
      .filter((n) => {
        const title = n.title || '';
        return !title.includes('Home vs Away') && !title.includes('Home Team') && !title.toLowerCase().includes('dummy');
      })
      .map((n) => {
        if ((n.audience?.total_devices ?? 0) > 0) return n;
        const devs = new Set<string>();
        for (const cid of n.club_ids || []) {
          audienceStats.followersByClubId.get(cid)?.forEach((d) => devs.add(d));
        }
        return { ...n, audience: { ...n.audience, total_devices: devs.size } };
      });
  }, [notificationsPayload, audienceStats.followersByClubId]);

  const metrics = useMemo(() => {
    const goals = realNotifications.filter((n) => n.event_type === 'GOAL' || n.event_type === 'score').length;
    const kickoffs = realNotifications.filter((n) => n.event_type === 'KICKOFF' || n.event_type === 'kickoff').length;
    const highlights = realNotifications.filter((n) => n.event_type === 'HIGHLIGHT_READY' || n.event_type === 'highlight').length;
    return { total: realNotifications.length, goals, kickoffs, highlights };
  }, [realNotifications]);

  const filteredNotifications = useMemo(() => {
    if (filterType === 'ALL') return realNotifications;
    return realNotifications.filter((n) => {
      const et = (n.event_type || '').toUpperCase();
      if (filterType === 'GOAL') return et === 'GOAL' || et === 'SCORE';
      if (filterType === 'KICKOFF') return et === 'KICKOFF';
      if (filterType === 'HIGHLIGHT') return et === 'HIGHLIGHT_READY' || et === 'HIGHLIGHT';
      if (filterType === 'FULLTIME') return et === 'FULL_TIME' || et === 'FULLTIME';
      return true;
    });
  }, [realNotifications, filterType]);

  const handleCopyNotif = (notif: NotificationItem) => {
    navigator.clipboard.writeText(JSON.stringify(notif, null, 2));
    setCopiedId(notif.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">Registered Devices</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-xl font-bold font-mono text-cyan-400">{audienceStats.totalDevices}</p>
            <span className="text-[11px] font-mono text-slate-400">({audienceStats.androidDevices} Android)</span>
          </div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">Favorited Clubs</p>
          <p className="text-xl font-bold font-mono text-indigo-400 mt-1">{audienceStats.topClubs.length} Active</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">Goal Alerts</p>
          <p className="text-xl font-bold font-mono text-emerald-400 mt-1">{metrics.goals}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">Dispatched FCM</p>
          <p className="text-xl font-bold font-mono text-white mt-1">{metrics.total}</p>
        </div>
      </div>

      <FcmDeliveryHealth days={deliveryDays} />

      {audienceStats.topClubs.length > 0 && (
        <ClubAudienceGrid clubs={audienceStats.topClubs} onSelectClub={(club) => setSelectedClubKey(club.key)} />
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['ALL', 'GOAL', 'KICKOFF', 'HIGHLIGHT', 'FULLTIME'].map((ft) => (
          <button
            key={ft}
            onClick={() => setFilterType(ft)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition shrink-0 ${
              filterType === ft
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            {ft}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filteredNotifications.length === 0 ? (
          <div className="p-12 text-center text-slate-500 font-mono text-sm bg-slate-900/40 rounded-xl border border-slate-800">
            No FCM notifications dispatched yet. Real notifications will appear here when subscribed club match events trigger for registered devices.
          </div>
        ) : (
          filteredNotifications.map((notif) => (
            <NotificationAlertCard
              key={notif.id}
              notif={notif}
              clubNamesById={clubNamesById}
              copied={copiedId === notif.id}
              onCopy={handleCopyNotif}
            />
          ))
        )}
      </div>

      <ClubSubscribersModal club={selectedClub} onClose={() => setSelectedClubKey(null)} />
    </div>
  );
}
