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
    <div className="bg-[#0A0A0C]/80 border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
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
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1A1C22] text-xs font-mono text-white/80">
            {dev.platform === 'web' ? (
              <Globe className="w-3 h-3 text-sky-400" />
            ) : (
              <Smartphone className="w-3 h-3 text-emerald-400" />
            )}
            {dev.platform}
            {dev.appVersion ? ` v${dev.appVersion}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-white/60 flex-wrap">
          <span className="truncate max-w-[260px]" title={dev.deviceId}>
            ID: {dev.deviceId}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            title="Copy device ID"
            className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          </button>
        </div>
      </div>

      <div className="flex sm:flex-col sm:items-end justify-between gap-1 shrink-0 text-xs font-mono">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#DFFF00]/12 text-[#DFFF00] border border-[#DFFF00]/35">
          <MapPin className="w-3 h-3" />
          {dev.country || 'Unknown'}
        </span>
        {dev.lastActive ? (
          <span className="text-white/60 text-xs">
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
      className="fixed inset-0 z-50 bg-[#0A0A0C]/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#121316] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0A0A0C] border border-white/10 flex items-center justify-center shrink-0">
              {club.crestUrl ? (
                <Image src={club.crestUrl} alt={club.name} width={32} height={32} className="w-8 h-8 object-contain" unoptimized />
              ) : (
                <Users className="w-5 h-5 text-white/45" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">{club.name}</h3>
              <p className="text-xs font-mono text-white/60">
                {club.clubId ? `Club ID ${club.clubId} · ` : ''}
                {club.count} subscribed device{club.count === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscriber modal"
            className="p-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {club.followers.length === 0 ? (
            <p className="text-xs font-mono text-white/45 text-center py-8">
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
