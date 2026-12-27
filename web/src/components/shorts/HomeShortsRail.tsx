'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap, ArrowRight } from 'lucide-react';
import { FootballShortRecord, getShorts } from '@/lib/shorts';
import HomeShortRailCard from './HomeShortRailCard';

export default function HomeShortsRail({ className = '' }: { className?: string }) {
  const [shorts, setShorts] = useState<FootballShortRecord[]>([]);

  useEffect(() => {
    getShorts({ limit: 6 }).then((data) => {
      if (data && data.length > 0) {
        setShorts(data);
      }
    });
  }, []);

  if (shorts.length === 0) return null;

  return (
    <section className={`w-full py-6 space-y-4 select-none ${className}`}>
      {/* Header */}
      <div className="w-full flex items-end justify-between px-1">
        <div>
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#DFFF00]" />
            <h2 className="font-scoreboard text-xl sm:text-2xl uppercase text-white tracking-wide leading-none">
              Shorts & Fast Clips
            </h2>
          </div>
          <p className="font-tech text-xs sm:text-sm text-white/75 mt-1">
            Instant vertical snips: 60-second wondergoals, VAR controversies, and viral tactical press moments.
          </p>
        </div>

        <Link
          href="/shorts"
          className="font-tech text-xs sm:text-sm font-bold uppercase tracking-wider text-[#DFFF00] hover:text-white transition-colors flex items-center gap-1.5 shrink-0"
        >
          <span>Open Shorts Vault</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* 9:16 Vertical Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {shorts.map((short) => (
          <HomeShortRailCard key={short.id} short={short} />
        ))}
      </div>
    </section>
  );
}
