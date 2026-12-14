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
    const typeOf = (n: NotificationItem) => (n.event_type || '').toUpperCase();
    const goals = realNotifications.filter((n) => typeOf(n) === 'GOAL' || typeOf(n) === 'SCORE').length;
    const kickoffs = realNotifications.filter((n) => typeOf(n) === 'KICKOFF').length;
    const highlights = realNotifications.filter((n) => typeOf(n) === 'HIGHLIGHT_READY' || typeOf(n) === 'HIGHLIGHT').length;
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
      if (filterType === 'UPCOMING') return et === 'UPCOMING';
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
        <div className="bg-[#121316] border border-white/10 rounded-2xl p-4">
          <p className="text-xs font-tech text-white/60 uppercase tracking-wider">Registered Devices</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-xl font-bold font-tech text-[#38BDF8]">{audienceStats.totalDevices}</p>
            <span className="text-xs font-tech text-white/55">({audienceStats.androidDevices} Android · {audienceStats.webDevices} Web)</span>
          </div>
        </div>
        <div className="bg-[#121316] border border-white/10 rounded-2xl p-4">
          <p className="text-xs font-tech text-white/60 uppercase tracking-wider">Favorited Clubs</p>
          <p className="text-xl font-bold font-tech text-[#DFFF00] mt-1">{audienceStats.topClubs.length} Active</p>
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

      <FcmDeliveryHealth
        days={deliveryDays}
        rawTotal={notificationsPayload?.raw_total ?? 0}
        rawOk={notificationsPayload?.raw_ok ?? 0}
        rawFailed={notificationsPayload?.raw_failed ?? 0}
      />

      {audienceStats.topClubs.length > 0 && (
        <ClubAudienceGrid clubs={audienceStats.topClubs} onSelectClub={(club) => setSelectedClubKey(club.key)} />
      )}

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['ALL', 'GOAL', 'KICKOFF', 'HIGHLIGHT', 'FULLTIME', 'UPCOMING'].map((ft) => (
          <button
            key={ft}
            onClick={() => setFilterType(ft)}
            className={`px-3 py-1.5 rounded-lg text-xs font-tech font-semibold transition shrink-0 cursor-pointer ${
              filterType === ft
                ? 'bg-[#DFFF00] text-[#0A0A0C]'
                : 'bg-[#121316] text-white/70 hover:text-white hover:bg-white/10 border border-white/10'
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
