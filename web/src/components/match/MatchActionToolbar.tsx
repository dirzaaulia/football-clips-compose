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

const SAVED_MATCHES_KEY = 'fc_saved_matches';

function readSavedMatches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_MATCHES_KEY) || '[]') as unknown;
    return Array.isArray(list) ? (list as string[]) : [];
  } catch {
    return [];
  }
}

function writeSavedMatch(matchId: string, saved: boolean): void {
  try {
    const list = readSavedMatches();
    const updated = saved ? Array.from(new Set([...list, matchId])) : list.filter((x) => x !== matchId);
    localStorage.setItem(SAVED_MATCHES_KEY, JSON.stringify(updated));
  } catch {
    // Storage unavailable (private mode / quota); the toggle still reflects in-session state.
  }
}

function useSavedMatch(matchId: string) {
  const [isSaved, setIsSaved] = useState<boolean>(() => readSavedMatches().includes(matchId));
  const toggle = () => {
    const next = !isSaved;
    setIsSaved(next);
    writeSavedMatch(matchId, next);
  };
  return { isSaved, toggle };
}

function useShareMatch(title: string, matchId: string) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/match/${matchId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User dismissed the share sheet or clipboard access was denied.
    }
  };
  return { copied, share };
}

export default function MatchActionToolbar({
  title,
  subtitle,
  matchId,
  venueName,
  attendance,
  toolsHref,
}: MatchActionToolbarProps) {
  const { isSaved, toggle } = useSavedMatch(String(matchId));
  const { copied, share } = useShareMatch(title, String(matchId));

  return (
    <div className="flex flex-col gap-3 pb-1 select-none">
      <MatchTitleBlock title={title} subtitle={subtitle} venueName={venueName} attendance={attendance} />
      <div className="flex flex-wrap items-center gap-2">
        {toolsHref && <ToolsLabLink href={toolsHref} />}
        <ShareMatchButton copied={copied} onShare={() => void share()} />
        <SaveMatchButton isSaved={isSaved} onToggle={toggle} />
      </div>
    </div>
  );
}

type TitleBlockProps = Pick<MatchActionToolbarProps, 'title' | 'subtitle' | 'venueName' | 'attendance'>;

function MatchTitleBlock({ title, subtitle, venueName, attendance }: TitleBlockProps) {
  return (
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
  );
}

function ToolsLabLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DFFF00]/15 hover:bg-[#DFFF00] text-[#DFFF00] hover:text-[#0A0A0C] text-xs font-tech font-bold uppercase tracking-wider border border-[#DFFF00]/40 transition-all"
      title="Compare Clubs in Tactical Tools Lab"
    >
      <Wrench className="w-3.5 h-3.5" />
      <span>Tactical Tools &amp; H2H Lab</span>
    </Link>
  );
}

function ShareMatchButton({ copied, onShare }: { copied: boolean; onShare: () => void }) {
  return (
    <button
      type="button"
      onClick={onShare}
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
  );
}

function SaveMatchButton({ isSaved, onToggle }: { isSaved: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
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
  );
}
