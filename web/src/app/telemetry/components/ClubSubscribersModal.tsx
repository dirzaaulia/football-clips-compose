'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { X, Users, Smartphone, Globe, MapPin, Copy, Check, Mail } from 'lucide-react';
import { ClubPopularity, ClubSubscriberDevice } from './clubAudienceHelper';
import { formatRelativeAge, formatWibDateTime } from './analytics/analyticsHelper';

interface ClubSubscribersModalProps {
  club: ClubPopularity | null;
  onClose: () => void;
}

function SubscriberRow({ dev }: { dev: ClubSubscriberDevice }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(dev.deviceId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          {dev.displayName || dev.email ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
              <Mail className="w-3 h-3 shrink-0" />
              {dev.displayName ? `${dev.displayName}${dev.email ? ` (${dev.email})` : ''}` : dev.email}
            </span>
          ) : null}
          <span className="text-sm font-semibold text-white truncate">
            {dev.deviceName || (dev.platform === 'web' ? 'Web Browser' : 'Android Device')}
          </span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
            {dev.platform === 'web' ? (
              <Globe className="w-3 h-3 text-sky-400" />
            ) : (
              <Smartphone className="w-3 h-3 text-emerald-400" />
            )}
            {dev.platform}
            {dev.appVersion ? ` v${dev.appVersion}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 flex-wrap">
          <span className="truncate max-w-[260px]" title={dev.deviceId}>
            ID: {dev.deviceId}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            title="Copy device ID"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
      </div>

      <div className="flex sm:flex-col sm:items-end justify-between gap-1 shrink-0 text-[11px] font-mono">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
          <MapPin className="w-3 h-3" />
          {dev.country || 'Unknown'}
        </span>
        {dev.lastActive ? (
          <span className="text-slate-400 text-[10px]">
            {formatWibDateTime(dev.lastActive)} · {formatRelativeAge(dev.lastActive)}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function ClubSubscribersModal({ club, onClose }: ClubSubscribersModalProps) {
  useEffect(() => {
    if (!club) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [club, onClose]);

  if (!club) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
              {club.crestUrl ? (
                <Image src={club.crestUrl} alt={club.name} width={32} height={32} className="w-8 h-8 object-contain" unoptimized />
              ) : (
                <Users className="w-5 h-5 text-slate-500" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">{club.name}</h3>
              <p className="text-xs font-mono text-slate-400">
                {club.clubId ? `Club ID ${club.clubId} · ` : ''}
                {club.count} subscribed device{club.count === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscriber modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {club.followers.length === 0 ? (
            <p className="text-xs font-mono text-slate-500 text-center py-8">
              No device metadata recorded for this club yet.
            </p>
          ) : (
            club.followers.map((dev) => <SubscriberRow key={dev.deviceId} dev={dev} />)
          )}
        </div>
      </div>
    </div>
  );
}
