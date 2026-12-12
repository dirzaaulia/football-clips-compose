'use client';

import React from 'react';
import { MatchEvent } from '@/lib/database';

export function GoalBallIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" className="stroke-[#DFFF00] fill-[#DFFF00]/20" />
      <polygon points="12 6 15 9 14 13 10 13 9 9 12 6" className="fill-[#DFFF00] stroke-none" />
      <path
        d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"
        className="stroke-[#DFFF00]"
      />
    </svg>
  );
}

export function parseMinute(clock?: string): number {
  if (!clock) return 45;
  const clean = clock.replace(/'/g, '').trim();
  if (clean.includes('+')) {
    const parts = clean.split('+');
    return (parseInt(parts[0], 10) || 45) + (parseInt(parts[1], 10) || 1);
  }
  return Math.min(Math.max(parseInt(clean, 10) || 1, 1), 120);
}

export function resolveEventKind(e: MatchEvent): 'goal' | 'red' | 'yellow' | 'sub' | null {
  const t = (e.type || e.type_text || '').toLowerCase();
  const txt = (e.text || '').toLowerCase();
  const isNonGoal =
    t.includes('disallowed') ||
    t.includes('no goal') ||
    t.includes('kick') ||
    t.includes('attempt') ||
    t.includes('miss') ||
    t.includes('save') ||
    t.includes('blocked') ||
    txt.includes('disallowed') ||
    txt.includes('saved');
  if (!isNonGoal && (e.scoring_play || t.includes('goal') || txt.startsWith('goal!'))) {
    return 'goal';
  }
  if (t.includes('red') || txt.includes('red card') || txt.includes('second yellow')) return 'red';
  if (t.includes('yellow') || txt.includes('yellow card')) return 'yellow';
  if (t.includes('sub')) return 'sub';
  return null;
}

export function extractScorerDisplayName(e: MatchEvent): string {
  const p = (e.player || '').trim();
  if (p && p.length <= 34 && !p.toLowerCase().startsWith('goal!')) return p;
  const raw = String(e.text || p || '');
  const m = raw.match(/\.\s*([A-ZÀ-Ž][a-zA-ZÀ-ž'.\-\s]{1,32}?)\s*\(/);
  if (m?.[1]) return m[1].trim();
  const m2 = raw.match(/^([A-ZÀ-Ž][a-zA-ZÀ-ž'.\-\s]{1,32}?)\s*\(/);
  if (m2?.[1]) return m2[1].trim();
  return 'Goal';
}
