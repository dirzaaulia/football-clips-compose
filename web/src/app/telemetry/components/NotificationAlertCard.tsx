'use client';

import React from 'react';
import { PlayCircle, Clock, Sparkles, Copy, Check, Users, Smartphone } from 'lucide-react';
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
    ? 'bg-[#DFFF00]/12 text-[#DFFF00] border-[#DFFF00]/35'
    : isHighlight
    ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
    : 'bg-white/15 text-white/80 border-white/10';

  const matchLabel =
    notif.home_team && notif.away_team && notif.home_team !== 'Home'
      ? `${notif.home_team} vs ${notif.away_team}`
      : notif.title || (notif.match_id ? `Match #${notif.match_id}` : 'Global Alert');

  return (
    <div className="bg-[#121316]/80 border border-white/10 rounded-xl px-4 py-2.5 space-y-1.5 hover:border-white/25 transition">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold font-mono border shrink-0 ${badgeClass}`}>
            {isGoal ? <PlayCircle className="w-3 h-3" /> : isKickoff ? <Clock className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
            {et || 'ALERT'}
          </span>
          {notif.ok === false && (
            <span className="px-2 py-0.5 rounded-full text-xs font-bold font-mono bg-rose-500/15 text-rose-400 border border-rose-500/30 shrink-0" title={notif.error}>
              SEND FAILED
            </span>
          )}
          <span className="text-xs font-bold text-white">{matchLabel}</span>
          {notif.body ? <span className="text-xs text-white/60 truncate">— {notif.body}</span> : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono text-white/80 whitespace-nowrap">
            {formatWibDateTime(notif.timestamp)}{' '}
            <span className="text-white/45">({formatRelativeAge(notif.timestamp)})</span>
          </span>
          <button
            type="button"
            onClick={() => onCopy(notif)}
            title="Copy FCM JSON"
            className="p-1 rounded-md text-white/60 hover:text-white hover:bg-white/10 border border-white/10"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs font-mono text-white/60">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          <Users className="w-3 h-3 text-[#DFFF00] shrink-0" />
          {(notif.club_ids || []).length > 0 ? (
            notif.club_ids.map((cid, idx) => {
              const club = clubNamesById?.[cid];
              return (
                <span key={cid} className="text-white/80">
                  {club ? club.name : `#${cid}`}
                  {idx < notif.club_ids.length - 1 ? ' · ' : ''}
                </span>
              );
            })
          ) : (
            <span>Global</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Smartphone className="w-3 h-3 text-emerald-400" />
          <span className={totalDevices > 0 ? 'text-emerald-400 font-bold' : 'text-white/45 font-bold'}>
            {totalDevices} device{totalDevices === 1 ? '' : 's'}
          </span>
          {distinctUsers > 0 && (
            <span className="text-white/45">({distinctUsers}u)</span>
          )}
        </div>
      </div>
    </div>
  );
}
