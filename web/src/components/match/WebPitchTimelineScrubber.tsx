'use client';

import React, { useMemo } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import { MomentumPoint } from './WebPitchXgHelper';
import { WebPitchPlay } from './WebPitchRadar';

interface WebPitchTimelineScrubberProps {
  momentum: MomentumPoint[];
  currentMinute: number;
  onMinuteChange: (minute: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  plays: WebPitchPlay[];
  homeColor: string;
  awayColor: string;
}

export default function WebPitchTimelineScrubber({
  momentum,
  currentMinute,
  onMinuteChange,
  isPlaying,
  onTogglePlay,
  onReset,
  plays,
  homeColor,
  awayColor,
}: WebPitchTimelineScrubberProps) {
  const eventPips = useMemo(() => buildEventPips(plays), [plays]);
  const wavePath = useMemo(() => buildMomentumWavePath(momentum), [momentum]);
  const pct = `${(currentMinute / 120) * 100}%`;

  return (
    <div className="bg-[#0E1116] border border-white/10 rounded-2xl p-3 space-y-2 select-none shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-tech">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="min-w-[40px] min-h-[40px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            aria-label={isPlaying ? 'Pause replay' : 'Play replay'}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="min-w-[40px] min-h-[40px] rounded-lg bg-white/5 hover:bg-white/10 text-white/75 hover:text-white flex items-center justify-center transition cursor-pointer"
            aria-label="Reset replay"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMinuteChange(120)}
            className={`min-h-[40px] px-3 py-1 rounded-md text-xs font-mono font-black uppercase border transition cursor-pointer ${
              currentMinute >= 120
                ? 'bg-[#DFFF00] text-[#0A0A0C] border-[#DFFF00]'
                : 'bg-white/5 text-white/80 border-white/10 hover:text-white'
            }`}
          >
            FT
          </button>
          <span className="font-mono font-black text-white text-xs sm:text-sm" data-testid="scrubber-minute">
            {currentMinute >= 120 ? 'FT' : `${currentMinute}'`}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-white/60 font-tech">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: homeColor }} />
            <span>Home</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: awayColor }} />
            <span>Away</span>
          </span>
        </div>
      </div>

      {/* Unified Video-Player Seekbar + Momentum Wave + Event Pips */}
      <div className="relative w-full h-10 bg-black/50 rounded-lg overflow-hidden border border-white/10">
        <div
          className="absolute inset-y-0 left-0 bg-[#DFFF00]/[0.07] pointer-events-none"
          style={{ width: pct }}
        />
        <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="w-full h-full pointer-events-none">
          <line x1="0" y1="15" x2="100" y2="15" stroke="rgba(255,255,255,0.16)" strokeWidth="0.5" strokeDasharray="1,1" />
          <path d={wavePath} fill="rgba(223,255,0,0.18)" stroke="#DFFF00" strokeWidth="0.8" />
        </svg>

        {eventPips.map((ep) => (
          <div
            key={ep.id}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full pointer-events-none border border-black/60"
            style={{
              left: `${(ep.minute / 120) * 100}%`,
              backgroundColor: ep.isGoal ? '#DFFF00' : ep.isCard ? '#F59E0B' : '#38BDF8',
            }}
          />
        ))}

        <div
          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] pointer-events-none z-10"
          style={{ left: pct }}
        >
          <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#DFFF00] border-2 border-[#0A0A0C] shadow" />
        </div>

        <input
          type="range"
          min={0}
          max={120}
          value={currentMinute}
          onChange={(e) => onMinuteChange(parseInt(e.target.value, 10))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
          aria-label="Match timeline minute scrubber"
        />
      </div>

      <div className="flex justify-between text-xs font-mono text-white/60 px-0.5">
        <span>0&apos; Kickoff</span>
        <span>HT 45&apos;</span>
        <span>FT 90&apos;+</span>
      </div>
    </div>
  );
}

function buildEventPips(plays: WebPitchPlay[]) {
  return plays
    .map((p) => {
      const m = p.clock.match(/(\d+)/);
      const min = m ? parseInt(m[1], 10) : -1;
      const t = (p.type_text || p.type || '').toLowerCase();
      const txt = (p.text || '').toLowerCase();
      const isGoal = t.includes('goal') && !t.includes('kick') && !t.includes('disallowed');
      const isCard = t.includes('card');
      const isShotOrSave = !t.includes('goal kick') && (t.includes('shot') || t.includes('attempt') || t.includes('save') || txt.includes('saved')) && p.x_percent != null && p.y_percent != null;
      return { id: p.id, minute: min, isGoal, isCard, keep: isGoal || isCard || isShotOrSave };
    })
    .filter((p) => p.keep && p.minute >= 0 && p.minute <= 120);
}

function buildMomentumWavePath(momentum: MomentumPoint[]): string {
  if (momentum.length === 0) return '';
  const maxAbs = Math.max(0.5, ...momentum.map((pt) => Math.abs(pt.netMomentum)));
  const maxMin = Math.max(90, momentum[momentum.length - 1]?.minute || 90);
  const points = momentum.map((pt) => {
    const x = (pt.minute / maxMin) * 100;
    const y = 15 - (pt.netMomentum / maxAbs) * 11;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return `M 0,15 L ${points.join(' L ')} L 100,15 Z`;
}
