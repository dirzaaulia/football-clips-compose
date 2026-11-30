'use client';

import React from 'react';
import { Bell, PlayCircle, Clock, Sparkles, Copy, Check, Users, Smartphone, Radio } from 'lucide-react';
import { NotificationItem } from '../types';
import { ClubNameEntry } from '../mapperHelper';
import { formatRelativeAge, formatWibDateTime } from './analytics/analyticsHelper';

interface NotificationAlertCardProps {
  notif: NotificationItem;
  clubNamesById?: Record<number, ClubNameEntry>;
  copied: boolean;
  onCopy: (notif: NotificationItem) => void;
}

export function NotificationAlertCard({ notif, clubNamesById, copied, onCopy }: NotificationAlertCardProps) {
  const et = (notif.event_type || '').toUpperCase();
  const isGoal = et === 'GOAL' || et === 'SCORE';
  const isKickoff = et === 'KICKOFF';
  const isHighlight = et === 'HIGHLIGHT_READY' || et === 'HIGHLIGHT';
  const totalDevices = notif.audience?.total_devices ?? notif.audience?.target_tokens ?? 0;
  const distinctUsers = notif.audience?.distinct_users ?? 0;

  const badgeClass = isGoal
    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
    : isKickoff
    ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
    : isHighlight
    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
    : 'bg-slate-700/60 text-slate-300 border-slate-600/40';

  const topics = [
    ...(notif.club_ids || []).map((id) => `club_${id}`),
    ...(notif.match_id ? [`match_${notif.match_id}`] : []),
  ];

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3 hover:border-slate-700 transition">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono border ${badgeClass}`}>
            {isGoal ? <PlayCircle className="w-3.5 h-3.5" /> : isKickoff ? <Clock className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
            {et || 'ALERT'}
          </span>
          {notif.ok === false && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-rose-500/15 text-rose-400 border border-rose-500/30" title={notif.error}>
              SEND FAILED
            </span>
          )}
          {notif.home_team && notif.away_team && notif.home_team !== 'Home' ? (
            <span className="text-xs font-bold text-white">{notif.home_team} vs {notif.away_team}</span>
          ) : (
            <span className="text-xs font-mono text-slate-400">Match #{notif.match_id}</span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right leading-tight">
            <p className="text-[11px] font-mono text-slate-300">{formatWibDateTime(notif.timestamp)}</p>
            <p className="text-[10px] font-mono text-slate-500">{formatRelativeAge(notif.timestamp)}</p>
          </div>
          <button
            onClick={() => onCopy(notif)}
            title="Copy FCM JSON"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-slate-800"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Android FCM Push Notification Preview */}
      <div className="bg-slate-950 border border-slate-800/90 rounded-xl p-3.5 space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <div className="flex items-center gap-1.5">
            <Bell className="w-3 h-3 text-cyan-400" />
            <span className="font-bold text-slate-300">FootballClips</span>
            <span>•</span>
            <span>fc_channel_live_scores</span>
          </div>
          <span className="text-cyan-400">FCM v1 Push</span>
        </div>
        <p className="text-sm font-bold text-white leading-snug">{notif.title || '(No Title)'}</p>
        <p className="text-xs text-slate-300 leading-relaxed">{notif.body || '(No Body)'}</p>
      </div>

      {/* Resolved Target Clubs & Topics */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
        <span className="inline-flex items-center gap-1 text-slate-400 mr-1">
          <Radio className="w-3 h-3 text-indigo-400" />
          Topics:
        </span>
        {topics.length > 0 ? (
          topics.map((t) => (
            <span key={t} className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              {t}
            </span>
          ))
        ) : (
          <span className="text-slate-500">Global</span>
        )}
      </div>

      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Users className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>Clubs:</span>
          {(notif.club_ids || []).length > 0 ? (
            notif.club_ids.map((cid) => {
              const club = clubNamesById?.[cid];
              return (
                <span key={cid} className="text-slate-200 font-semibold">
                  {club ? `${club.name} (#${cid})` : `#${cid}`}
                </span>
              );
            })
          ) : (
            <span>Global</span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-emerald-400 font-bold">
            {totalDevices} device{totalDevices === 1 ? '' : 's'}
          </span>
          {distinctUsers > 0 && (
            <span className="text-slate-400">({distinctUsers} user{distinctUsers === 1 ? '' : 's'})</span>
          )}
        </div>
      </div>
    </div>
  );
}
