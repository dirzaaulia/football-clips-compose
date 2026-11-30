'use client';

import React, { useState, useMemo } from 'react';
import { NotificationItem, NotificationsPayload, AudiencePayload, UserAnalyticsEvent } from '../types';
import { ClubNameEntry } from '../mapperHelper';
import { NotificationAlertCard } from './NotificationAlertCard';
import { ClubAudienceGrid, ClubPopularity } from './ClubAudienceGrid';
import { FcmDeliveryHealth } from './FcmDeliveryHealth';
import { FcmDeliveryDay } from '../fcmLiveData';

interface NotificationsPipelineViewProps {
  notificationsPayload?: NotificationsPayload | null;
  audiencePayload?: AudiencePayload | null;
  clubNamesById?: Record<number, ClubNameEntry>;
  analyticsEvents?: UserAnalyticsEvent[];
  deliveryDays?: FcmDeliveryDay[];
}

function slugifyClub(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function NotificationsPipelineView({
  notificationsPayload,
  audiencePayload,
  clubNamesById,
  analyticsEvents = [],
  deliveryDays = [],
}: NotificationsPipelineViewProps) {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const audienceStats = useMemo(() => {
    const devices = Object.values(audiencePayload?.devices || {});
    const totalDevices = audiencePayload?.total_registered_devices || devices.length;
    const androidDevices = devices.filter((d) => d.platform === 'android').length || devices.length;
    const webDevices = devices.filter((d) => d.platform === 'web').length;
    const totalUsers = audiencePayload?.total_registered_users || 0;

    // Track per-device club follows from both audience snapshot and analytics events
    const deviceClubs = new Map<string, Set<string>>();
    for (const [devId, dev] of Object.entries(audiencePayload?.devices || {})) {
      const set = new Set<string>();
      for (const cid of dev.favorite_clubs || []) set.add(String(cid));
      if (set.size > 0) deviceClubs.set(devId, set);
    }

    const slugToId = new Map<string, string>();
    for (const [id, c] of Object.entries(clubNamesById || {})) slugToId.set(slugifyClub(c.name), id);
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
      if (action === 'unfollow' || action === 'remove') {
        set.delete(rawClub);
      } else {
        set.add(rawClub);
      }
      deviceClubs.set(devId, set);
    }

    const clubCounts = new Map<string, number>();
    for (const set of deviceClubs.values()) {
      for (const key of set) {
        clubCounts.set(key, (clubCounts.get(key) || 0) + 1);
      }
    }
    if (audiencePayload?.clubs) {
      for (const [cidStr, cObj] of Object.entries(audiencePayload.clubs)) {
        if (!clubCounts.has(cidStr) && (cObj.total_devices || 0) > 0) {
          clubCounts.set(cidStr, cObj.total_devices || 0);
        }
      }
    }

    const topClubs: ClubPopularity[] = Array.from(clubCounts.entries())
      .map(([key, count]) => {
        const numericId = Number(key);
        const isNumeric = Number.isFinite(numericId) && numericId > 0;
        const club = isNumeric ? clubNamesById?.[numericId] : undefined;
        const stats = audiencePayload?.clubs?.[key];
        return {
          key,
          clubId: isNumeric ? numericId : undefined,
          name: club?.name || eventNames.get(key) || (isNumeric ? `Club #${numericId}` : key),
          crestUrl: club?.crestUrl,
          count,
          android: stats?.platform_breakdown?.android ?? count,
          web: stats?.platform_breakdown?.web ?? 0,
          lastFollowed: stats?.last_followed,
        };
      })
      .sort((a, b) => b.count - a.count);

    return { totalDevices, androidDevices, webDevices, totalUsers, topClubs };
  }, [audiencePayload, analyticsEvents, clubNamesById]);

  const realNotifications = useMemo(() => {
    const raw = notificationsPayload?.notifications || [];
    return raw.filter((n) => {
      const title = n.title || '';
      return !title.includes('Home vs Away') && !title.includes('Home Team') && !title.toLowerCase().includes('dummy');
    });
  }, [notificationsPayload]);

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

      {audienceStats.topClubs.length > 0 && <ClubAudienceGrid clubs={audienceStats.topClubs} />}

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

      <div className="space-y-3">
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
    </div>
  );
}
