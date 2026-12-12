'use client';

import React, { useState, useMemo } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { MatchEvent } from '@/lib/database';
import {
  GoalBallIcon,
  parseMinute,
  resolveEventKind,
  extractScorerDisplayName,
} from './matchScrubberHelpers';

export { GoalBallIcon, parseMinute, extractScorerDisplayName };

interface ScrubberNode {
  id: string;
  minute: number;
  pct: number;
  origPct: number;
  tier: 0 | 1;
  side: 'home' | 'away';
  kind: 'goal' | 'red' | 'yellow' | 'sub';
  clockLabel: string;
  playerName: string;
  assistName?: string | null;
  teamName: string;
  typeLabel: string;
}

interface MatchScrubberStripProps {
  events: MatchEvent[];
  homeName: string;
  awayName: string;
  homeColor?: string;
  awayColor?: string;
}

export default function MatchScrubberStrip({
  events,
  homeName,
  awayName,
  homeColor = '#DFFF00',
  awayColor = '#38BDF8',
}: MatchScrubberStripProps) {
  const nodes = useMemo<ScrubberNode[]>(() => {
    const raw: ScrubberNode[] = [];
    events.forEach((e, idx) => {
      const kind = resolveEventKind(e);
      if (!kind || kind === 'sub') return;
      const minute = parseMinute(e.clock);
      const side: 'home' | 'away' = e.side === 'away' ? 'away' : 'home';
      const pct = Math.min(Math.max((minute / 95) * 100, 4), 96);
      raw.push({
        id: e.id || `sc-${idx}`,
        minute,
        pct,
        origPct: pct,
        tier: 0,
        side,
        kind,
        clockLabel: e.clock || `${minute}'`,
        playerName: extractScorerDisplayName(e),
        assistName: e.assist,
        teamName: side === 'home' ? homeName : awayName,
        typeLabel: kind === 'goal' ? 'Goal' : kind === 'red' ? 'Red Card' : 'Yellow Card',
      });
    });

    (['home', 'away'] as const).forEach((lane) => {
      const laneNodes = raw.filter((n) => n.side === lane).sort((a, b) => a.minute - b.minute);
      for (let i = 1; i < laneNodes.length; i++) {
        const prev = laneNodes[i - 1];
        if (Math.abs(laneNodes[i].pct - prev.pct) < 6.8) {
          laneNodes[i].tier = prev.tier === 0 ? 1 : 0;
          if (laneNodes[i].tier === prev.tier) laneNodes[i].pct = Math.min(96, prev.pct + 4.5);
        }
      }
    });

    return raw.sort((a, b) => a.minute - b.minute);
  }, [events, homeName, awayName]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || nodes.find((n) => n.kind === 'goal') || nodes[0] || null,
    [nodes, selectedId],
  );

  if (nodes.length === 0) return null;

  return (
    <div className="pt-3 border-t border-white/10 space-y-2.5 select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-tech uppercase tracking-wider text-white/80">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-extrabold text-white">Key Moments</span>
          <span className="inline-flex items-center gap-1.5 font-bold text-white/90">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: homeColor }} />
            <span>{homeName}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-bold text-white/90">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: awayColor }} />
            <span>{awayName}</span>
          </span>
        </div>
        <div className="flex items-center gap-3 font-bold">
          <span className="inline-flex items-center gap-1"><GoalBallIcon className="w-3.5 h-3.5" /><span>Goal</span></span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-3 rounded-[1px] bg-amber-400 inline-block" /><span>YC</span></span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-3 rounded-[1px] bg-rose-500 inline-block" /><span>RC</span></span>
        </div>
      </div>

      <div className="relative w-full h-22 bg-[#0A0A0C] border border-white/10 rounded-xl px-6 flex items-center shadow-inner">
        <div className="relative w-full h-1 bg-white/15 rounded-full">
          <span className="absolute -left-4 -top-3 text-xs font-mono text-white/70 font-bold">0&apos;</span>
          <div className="absolute left-1/2 -top-3 -translate-x-1/2 flex flex-col items-center z-0">
            <span className="px-2 py-0.5 rounded bg-[#16181D] border border-white/15 text-xs font-mono font-bold text-white/80">HT</span>
          </div>
          <span className="absolute -right-4 -top-3 text-xs font-mono text-white/70 font-bold">90&apos;+</span>

          {nodes.map((node) => {
            const isHome = node.side === 'home';
            const teamAccent = isHome ? homeColor : awayColor;
            const isSelected = activeNode?.id === node.id;
            const isTier1 = node.tier === 1;
            return (
              <div
                key={node.id}
                style={{ left: `${node.pct}%` }}
                className={`absolute -translate-x-1/2 flex flex-col items-center z-10 transition-transform ${
                  isHome ? (isTier1 ? '-top-12' : '-top-7') : isTier1 ? 'top-4' : 'top-1.5'
                } ${isSelected ? 'scale-110 z-30' : 'hover:scale-105 opacity-95 hover:opacity-100'}`}
              >
                {!isHome && (
                  <span
                    className={`w-0.5 transition-colors ${isTier1 ? 'h-3.5 mb-0.5' : 'h-1.5 mb-0.5'}`}
                    style={{ backgroundColor: teamAccent, opacity: isSelected ? 1 : 0.7 }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  onMouseEnter={() => setSelectedId(node.id)}
                  style={{
                    borderColor: teamAccent,
                    backgroundColor: isSelected ? `${teamAccent}33` : '#121419',
                  }}
                  className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border-2 text-xs font-mono font-bold text-white shadow-md cursor-pointer transition-all ${
                    isSelected ? 'ring-2 ring-white/50 shadow-lg' : ''
                  }`}
                >
                  {node.kind === 'goal' ? (
                    <GoalBallIcon className="w-3 h-3 shrink-0" />
                  ) : node.kind === 'red' ? (
                    <span className="w-2.5 h-3 rounded-[1px] bg-rose-500 shrink-0" />
                  ) : node.kind === 'yellow' ? (
                    <span className="w-2.5 h-3 rounded-[1px] bg-amber-400 shrink-0" />
                  ) : (
                    <ArrowLeftRight className="w-3 h-3 text-[#38BDF8] shrink-0" />
                  )}
                  <span>{node.clockLabel}</span>
                </button>
                {isHome && (
                  <span
                    className={`w-0.5 transition-colors ${isTier1 ? 'h-3.5 mt-0.5' : 'h-1.5 mt-0.5'}`}
                    style={{ backgroundColor: teamAccent, opacity: isSelected ? 1 : 0.7 }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {activeNode && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs sm:text-sm font-tech">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="px-2 py-0.5 rounded font-mono text-xs font-bold shrink-0"
              style={{
                backgroundColor: `${activeNode.side === 'home' ? homeColor : awayColor}26`,
                color: activeNode.side === 'home' ? homeColor : awayColor,
              }}
            >
              {activeNode.clockLabel}
            </span>
            <span className="font-extrabold text-white truncate">{activeNode.playerName}</span>
            {activeNode.assistName && <span className="text-white/75 text-xs hidden sm:inline">(Assist: {activeNode.assistName})</span>}
          </div>
          <div className="flex items-center gap-2.5 shrink-0 text-xs font-medium">
            <span
              className="font-bold"
              style={{ color: activeNode.side === 'home' ? homeColor : awayColor }}
            >
              {activeNode.teamName}
            </span>
            <span className="px-2.5 py-0.5 rounded bg-white/10 text-white/90 font-bold uppercase">{activeNode.typeLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
}
