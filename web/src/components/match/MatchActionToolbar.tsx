'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Share2, Bookmark, BookmarkCheck, Check, MapPin, Wrench } from 'lucide-react';

interface MatchActionToolbarProps {
  title: string;
  subtitle: string;
  matchId: string | number;
  venueName?: string | null;
  attendance?: number | null;
  toolsHref?: string;
}

export default function MatchActionToolbar({
  title,
  subtitle,
  matchId,
  venueName,
  attendance,
  toolsHref,
}: MatchActionToolbarProps) {
  const storageKey = 'fc_saved_matches';
  const [isSaved, setIsSaved] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || '[]') as string[];
      return Array.isArray(list) && list.includes(String(matchId));
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);

  const handleToggleSave = () => {
    setIsSaved((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          const list = JSON.parse(localStorage.getItem(storageKey) || '[]') as string[];
          const idStr = String(matchId);
          const updated = next
            ? Array.from(new Set([...(Array.isArray(list) ? list : []), idStr]))
            : (Array.isArray(list) ? list : []).filter((x) => x !== idStr);
          localStorage.setItem(storageKey, JSON.stringify(updated));
        } catch {}
      }
      return next;
    });
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/match/${matchId}` : '';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {}
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {}
    }
  };

  return (
    <div className="flex flex-col gap-3 pb-1 select-none">
      <div className="min-w-0">
        <h1 className="font-scoreboard text-2xl sm:text-3xl tracking-wider text-white uppercase leading-tight truncate">
          {title}
        </h1>
        <p className="font-tech text-xs text-white/75 flex items-center gap-2 mt-1 flex-wrap">
          <span>{subtitle}</span>
          {venueName && (
            <span className="inline-flex items-center gap-1 text-white/85 font-medium">
              <span className="text-white/40">•</span>
              <MapPin className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>
                {venueName}
                {attendance ? ` (${attendance.toLocaleString()})` : ''}
              </span>
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {toolsHref && (
          <Link
            href={toolsHref}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DFFF00]/15 hover:bg-[#DFFF00] text-[#DFFF00] hover:text-[#0A0A0C] text-xs font-tech font-bold uppercase tracking-wider border border-[#DFFF00]/40 transition-all"
            title="Compare Clubs in Tactical Tools Lab"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Tactical Tools &amp; H2H Lab</span>
          </Link>
        )}

        <button
          type="button"
          onClick={handleShare}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#121316] hover:bg-[#1A1C22] text-white/85 hover:text-white border border-white/10 text-xs font-tech font-bold uppercase tracking-wider transition-all cursor-pointer"
          title="Share Match"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span className="text-[#DFFF00]">Copied!</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>Share</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleToggleSave}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-tech font-bold uppercase tracking-wider transition-all cursor-pointer ${
            isSaved
              ? 'bg-[#DFFF00]/15 text-[#DFFF00] border-[#DFFF00]/40'
              : 'bg-[#121316] hover:bg-[#1A1C22] text-white/85 hover:text-white border-white/10'
          }`}
          title={isSaved ? 'Saved to Playlist' : 'Save Highlight'}
        >
          {isSaved ? (
            <>
              <BookmarkCheck className="w-3.5 h-3.5 text-[#DFFF00]" />
              <span>Saved</span>
            </>
          ) : (
            <>
              <Bookmark className="w-3.5 h-3.5" />
              <span>Save</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
