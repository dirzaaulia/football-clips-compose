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

function toScrubberNode(e: MatchEvent, idx: number, homeName: string, awayName: string): ScrubberNode | null {
  const kind = resolveEventKind(e);
  if (!kind || kind === 'sub') return null;
  const minute = parseMinute(e.clock);
  const side: 'home' | 'away' = e.side === 'away' ? 'away' : 'home';
  const pct = Math.min(Math.max((minute / 95) * 100, 4), 96);
  return {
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
  };
}

/** Alternates tiers (and nudges right) for events too close together in one lane, so pins never overlap. */
function staggerLane(laneNodes: ScrubberNode[]): void {
  for (let i = 1; i < laneNodes.length; i++) {
    const prev = laneNodes[i - 1];
    if (Math.abs(laneNodes[i].pct - prev.pct) < 6.8) {
      laneNodes[i].tier = prev.tier === 0 ? 1 : 0;
      if (laneNodes[i].tier === prev.tier) laneNodes[i].pct = Math.min(96, prev.pct + 4.5);
    }
  }
}

function buildScrubberNodes(events: MatchEvent[], homeName: string, awayName: string): ScrubberNode[] {
  const raw = events
    .map((e, idx) => toScrubberNode(e, idx, homeName, awayName))
    .filter((n): n is ScrubberNode => n !== null);
  (['home', 'away'] as const).forEach((lane) => {
    staggerLane(raw.filter((n) => n.side === lane).sort((a, b) => a.minute - b.minute));
  });
  return raw.sort((a, b) => a.minute - b.minute);
}

export default function MatchScrubberStrip({
  events,
  homeName,
  awayName,
  homeColor = '#DFFF00',
  awayColor = '#38BDF8',
}: MatchScrubberStripProps) {
  const nodes = useMemo(() => buildScrubberNodes(events, homeName, awayName), [events, homeName, awayName]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeNode = useMemo(
    () => nodes.find((n) => n.id === selectedId) || nodes.find((n) => n.kind === 'goal') || nodes[0] || null,
    [nodes, selectedId],
  );
  const accentFor = (node: ScrubberNode) => (node.side === 'home' ? homeColor : awayColor);

  if (nodes.length === 0) return null;

  return (
    <div className="pt-3 border-t border-white/10 space-y-2.5 select-none">
      <ScrubberLegend homeName={homeName} awayName={awayName} homeColor={homeColor} awayColor={awayColor} />
      <div className="relative w-full h-22 bg-[#0A0A0C] border border-white/10 rounded-xl px-6 flex items-center shadow-inner">
        <div className="relative w-full h-1 bg-white/15 rounded-full">
          <TimelineMarkers />
          {nodes.map((node) => (
            <ScrubberPin
              key={node.id}
              node={node}
              accent={accentFor(node)}
              isSelected={activeNode?.id === node.id}
              onSelect={setSelectedId}
            />
          ))}
        </div>
      </div>
      {activeNode && <ActiveMomentBar node={activeNode} accent={accentFor(activeNode)} />}
    </div>
  );
}

interface LegendProps {
  homeName: string;
  awayName: string;
  homeColor: string;
  awayColor: string;
}

function ScrubberLegend({ homeName, awayName, homeColor, awayColor }: LegendProps) {
  return (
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
  );
}

function TimelineMarkers() {
  return (
    <>
      <span className="absolute -left-4 -top-3 text-xs font-mono text-white/70 font-bold">0&apos;</span>
      <div className="absolute left-1/2 -top-3 -translate-x-1/2 flex flex-col items-center z-0">
        <span className="px-2 py-0.5 rounded bg-[#16181D] border border-white/15 text-xs font-mono font-bold text-white/80">HT</span>
      </div>
      <span className="absolute -right-4 -top-3 text-xs font-mono text-white/70 font-bold">90&apos;+</span>
    </>
  );
}

function ScrubberEventGlyph({ kind }: { kind: ScrubberNode['kind'] }) {
  if (kind === 'goal') return <GoalBallIcon className="w-3 h-3 shrink-0" />;
  if (kind === 'red') return <span className="w-2.5 h-3 rounded-[1px] bg-rose-500 shrink-0" />;
  if (kind === 'yellow') return <span className="w-2.5 h-3 rounded-[1px] bg-amber-400 shrink-0" />;
  return <ArrowLeftRight className="w-3 h-3 text-[#38BDF8] shrink-0" />;
}

function PinStem({ accent, isTier1, isSelected, below }: { accent: string; isTier1: boolean; isSelected: boolean; below: boolean }) {
  const size = isTier1 ? 'h-3.5' : 'h-1.5';
  return (
    <span
      className={`w-0.5 transition-colors ${size} ${below ? 'mt-0.5' : 'mb-0.5'}`}
      style={{ backgroundColor: accent, opacity: isSelected ? 1 : 0.7 }}
    />
  );
}

interface ScrubberPinProps {
  node: ScrubberNode;
  accent: string;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

function ScrubberPin({ node, accent, isSelected, onSelect }: ScrubberPinProps) {
  const isHome = node.side === 'home';
  const isTier1 = node.tier === 1;
  const offset = isHome ? (isTier1 ? '-top-12' : '-top-7') : isTier1 ? 'top-4' : 'top-1.5';
  return (
    <div
      style={{ left: `${node.pct}%` }}
      className={`absolute -translate-x-1/2 flex flex-col items-center z-10 transition-transform ${offset} ${isSelected ? 'scale-110 z-30' : 'hover:scale-105 opacity-95 hover:opacity-100'}`}
    >
      {!isHome && <PinStem accent={accent} isTier1={isTier1} isSelected={isSelected} below={false} />}
      <button
        type="button"
        onClick={() => onSelect(node.id)}
        onMouseEnter={() => onSelect(node.id)}
        aria-label={`${node.clockLabel} ${node.typeLabel}, ${node.playerName}`}
        aria-pressed={isSelected}
        style={{ borderColor: accent, backgroundColor: isSelected ? `${accent}33` : '#121419' }}
        className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border-2 text-xs font-mono font-bold text-white shadow-md cursor-pointer transition-all ${isSelected ? 'ring-2 ring-white/50 shadow-lg' : ''}`}
      >
        <ScrubberEventGlyph kind={node.kind} />
        <span>{node.clockLabel}</span>
      </button>
      {isHome && <PinStem accent={accent} isTier1={isTier1} isSelected={isSelected} below />}
    </div>
  );
}

function ActiveMomentBar({ node, accent }: { node: ScrubberNode; accent: string }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs sm:text-sm font-tech">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className="px-2 py-0.5 rounded font-mono text-xs font-bold shrink-0"
          style={{
            backgroundColor: `${accent}26`,
            color: accent,
          }}
        >
          {node.clockLabel}
        </span>
        <span className="font-extrabold text-white truncate">{node.playerName}</span>
        {node.assistName && <span className="text-white/75 text-xs hidden sm:inline">(Assist: {node.assistName})</span>}
      </div>
      <div className="flex items-center gap-2.5 shrink-0 text-xs font-medium">
        <span
          className="font-bold"
          style={{ color: accent }}
        >
          {node.teamName}
        </span>
        <span className="px-2.5 py-0.5 rounded bg-white/10 text-white/90 font-bold uppercase">{node.typeLabel}</span>
      </div>
    </div>
  );
}
