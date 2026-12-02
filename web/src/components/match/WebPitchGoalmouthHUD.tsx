'use client';

import React from 'react';
import { WebPitchPlay } from './WebPitchRadar';

interface WebPitchGoalmouthHUDProps {
  goalPosY: number | null | undefined;
  outcomeLabel: string;
  xg: number;
  xgot: number;
  shots?: WebPitchPlay[];
  selectedShotId?: string;
  onSelectShot?: (play: WebPitchPlay) => void;
}

export default function WebPitchGoalmouthHUD({
  goalPosY,
  outcomeLabel,
  xg,
  xgot,
  shots = [],
  selectedShotId,
  onSelectShot,
}: WebPitchGoalmouthHUDProps) {
  const normY = goalPosY != null ? goalPosY : 50;
  const ballX = Math.max(8, Math.min(92, 15 + ((normY - 44.8) / 10.4) * 70));
  const isGoal = outcomeLabel.toLowerCase() === 'goal';
  const isSaved = outcomeLabel.toLowerCase() === 'saved';
  const ballY = isGoal ? 32 : isSaved ? 40 : 12;
  const hitColor = isGoal ? '#DFFF00' : isSaved ? '#38BDF8' : '#F59E0B';
  const backgroundShots = shots.filter((s) => s.goal_position_y != null && s.id !== selectedShotId).slice(0, 12);

  return (
    <div className="bg-[#0B0D11]/95 border border-white/10 rounded-xl p-2.5 space-y-2 select-none shadow-lg backdrop-blur-md">
      <div className="flex items-center justify-between text-xs font-tech text-white/70">
        <span className="uppercase tracking-wider font-extrabold text-[10px]">Goalmouth Placement</span>
        <span className="font-mono text-[#DFFF00] font-black text-[11px]">{outcomeLabel}</span>
      </div>

      <div className="relative w-full aspect-[2.8/1] bg-[#06080A] rounded-lg border border-white/10 overflow-hidden">
        <svg viewBox="0 0 100 48" className="w-full h-full">
          <defs>
            <pattern id="netMesh" width="4" height="4" patternUnits="userSpaceOnUse">
              <path d="M 0 4 L 4 0 M 0 0 L 4 4" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.4" />
            </pattern>
          </defs>
          <rect x="15" y="8" width="70" height="38" fill="url(#netMesh)" />
          <line x1="15" y1="8" x2="85" y2="8" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="15" y1="8" x2="15" y2="46" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="85" y1="8" x2="85" y2="46" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="10" y1="46" x2="90" y2="46" stroke="rgba(255,255,255,0.3)" strokeWidth="0.8" />

          {backgroundShots.map((s) => {
            const x = Math.max(8, Math.min(92, 15 + (((s.goal_position_y ?? 50) - 44.8) / 10.4) * 70));
            const txt = (s.type_text || s.type || '').toLowerCase();
            const g = txt.includes('goal');
            return (
              <circle
                key={s.id}
                cx={x}
                cy={g ? 30 : 38}
                r="1.5"
                fill={g ? '#DFFF00' : '#38BDF8'}
                fillOpacity="0.45"
                className="cursor-pointer"
                onClick={(e) => { e.stopPropagation(); onSelectShot?.(s); }}
              />
            );
          })}

          <circle cx={ballX} cy={ballY} r="3.4" fill={hitColor} opacity="0.35">
            <animate attributeName="r" values="2.8;4.3;2.8" dur="1.5s" repeatCount="indefinite" />
          </circle>
          <circle cx={ballX} cy={ballY} r="2.2" fill={hitColor} stroke="#0B0D11" strokeWidth="0.6" />
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs font-mono text-center">
        <div className="bg-white/5 rounded-lg px-2 py-1">
          <span className="text-white/50 block text-[10px] font-bold">xG</span>
          <span className="font-extrabold text-white text-xs">{xg.toFixed(2)}</span>
        </div>
        <div className="bg-white/5 rounded-lg px-2 py-1">
          <span className="text-white/50 block text-[10px] font-bold">xGOT</span>
          <span className="font-extrabold text-[#DFFF00] text-xs">{xgot.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
}
