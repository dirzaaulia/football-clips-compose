'use client';

import React from 'react';
import { WebPitchPlay } from './WebPitchRadar';

interface WebShotStepperProps {
  plays: WebPitchPlay[];
  selectedPlay: WebPitchPlay | null;
  onSelectPlay: (play: WebPitchPlay) => void;
}

export default function WebShotStepper({
  plays,
  selectedPlay,
  onSelectPlay,
}: WebShotStepperProps) {
  if (plays.length === 0) return null;
  const idx = Math.max(0, plays.findIndex((p) => p.id === selectedPlay?.id));
  return (
    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
      <button
        type="button"
        disabled={idx <= 0}
        onClick={() => idx > 0 && onSelectPlay(plays[idx - 1])}
        className="px-2.5 py-1 rounded-lg bg-[#16181D] border border-white/10 text-white font-bold disabled:opacity-40 cursor-pointer"
      >
        &lt; Prev
      </button>
      <span className="text-white/70 font-bold">Shot {idx + 1} / {plays.length}</span>
      <button
        type="button"
        disabled={idx >= plays.length - 1}
        onClick={() => idx < plays.length - 1 && onSelectPlay(plays[idx + 1])}
        className="px-2.5 py-1 rounded-lg bg-[#16181D] border border-white/10 text-white font-bold disabled:opacity-40 cursor-pointer"
      >
        Next &gt;
      </button>
    </div>
  );
}

export function WebHeatmapLegend() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white/[0.03] border border-white/5 p-2 rounded-lg text-white/70">
      <span className="font-semibold">Action Density</span>
      <div className="flex items-center gap-3 font-bold">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Low</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500" /> Med</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> High</span>
      </div>
    </div>
  );
}
