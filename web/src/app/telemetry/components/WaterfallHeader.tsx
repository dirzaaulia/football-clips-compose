'use client';

import React from 'react';
import {
  ChevronDown, ChevronUp, CheckCircle, Clock, AlertTriangle,
  Copy, Check, Calendar, RotateCcw, Globe, Layers, Tv,
} from 'lucide-react';
import type { MatchCycleRun, MatchWaterfall } from '../types';

interface WaterfallHeaderProps {
  waterfall: MatchWaterfall;
  activeCycle: MatchCycleRun;
  isOpen: boolean;
  isLinked: boolean;
  isCooldown: boolean;
  isReset: boolean;
  isReSearching: boolean;
  copied: boolean;
  onToggle: () => void;
  onReSearch: (e: React.MouseEvent) => void;
  onCopyJson: (e: React.MouseEvent) => void;
}

const SOURCE_LABELS: Record<string, string> = {
  WEBSUB: 'WebSub',
  RSS: 'RSS',
  API: 'YouTube API',
};

export function WaterfallHeader({
  waterfall,
  activeCycle,
  isOpen,
  isLinked,
  isCooldown,
  isReset,
  isReSearching,
  copied,
  onToggle,
  onReSearch,
  onCopyJson,
}: WaterfallHeaderProps) {
  const sourceName = waterfall.ingestionSource || activeCycle.ingestionSource;
  const wwPct =
    waterfall.cumulativeAvailability?.percentage ??
    waterfall.worldwidePercentage ??
    activeCycle.worldwidePercentage;
  const isWorldwideGood =
    waterfall.cumulativeAvailability?.targetMarketsStatus === 'ALL_COVERED' ||
    (waterfall.worldwidePercentage ?? 0) >= 90;

  return (
    <div
      onClick={onToggle}
      className={`p-3.5 sm:p-4 cursor-pointer select-none transition ${
        isOpen
          ? 'sticky top-24 z-10 bg-slate-900/95 backdrop-blur-md border-b border-slate-800/90 rounded-t-xl shadow-md'
          : 'hover:bg-slate-800/40 rounded-xl'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h4 className="text-sm sm:text-base font-bold text-slate-100 truncate">
            {waterfall.title}
          </h4>
          {waterfall.homeScore !== null && waterfall.homeScore !== undefined && (
            <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-xs font-bold border border-slate-700 shrink-0">
              {waterfall.homeScore} - {waterfall.awayScore ?? 0}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isReset ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30">
              <Clock className="w-3 h-3" /> DUE NOW
            </span>
          ) : isLinked ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <CheckCircle className="w-3 h-3" /> LINKED
            </span>
          ) : isCooldown ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
              <Clock className="w-3 h-3" /> COOLDOWN
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/15 text-slate-400 border border-slate-500/30">
              <AlertTriangle className="w-3 h-3" /> {activeCycle.status}
            </span>
          )}
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-800/60 text-xs font-mono text-slate-400">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span>ID: {waterfall.matchId}</span>
          {waterfall.date && (
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-500" />
              {waterfall.date}
            </span>
          )}
          {isLinked && sourceName && (
            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
              {SOURCE_LABELS[sourceName] || sourceName}
            </span>
          )}
          {isLinked && (waterfall.linkedChannelHandle || activeCycle.linkedChannelHandle) && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 inline-flex items-center gap-1">
              <Tv className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate max-w-[140px] sm:max-w-[200px]">
                {waterfall.linkedChannelHandle || activeCycle.linkedChannelHandle}
              </span>
            </span>
          )}
          {isLinked && wwPct !== undefined && (
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border inline-flex items-center gap-1 ${
                isWorldwideGood
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              }`}
            >
              <Globe className="w-2.5 h-2.5 shrink-0" />
              <span>{wwPct}% WW</span>
            </span>
          )}
          {isLinked && (waterfall.cumulativeAvailability?.videoBreakdowns?.length ?? 0) > 1 && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 inline-flex items-center gap-1">
              <Layers className="w-2.5 h-2.5 shrink-0" />
              <span>+1 Backup</span>
            </span>
          )}
          {!isLinked && !isReset && (activeCycle.nextCycleEta || waterfall.nextCycleEta) && (
            <span className="text-sky-400 text-[11px] flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{activeCycle.nextCycleEta || waterfall.nextCycleEta}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onReSearch}
            disabled={isReSearching}
            title="Reset highlight and re-queue search"
            className="p-1 rounded text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 transition border border-slate-800 disabled:opacity-50"
          >
            {isReSearching ? (
              <RotateCcw className="w-3.5 h-3.5 animate-pulse text-amber-400" />
            ) : isReset ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onCopyJson}
            title="Copy match JSON"
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition border border-slate-800"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
