'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function HeroNavArrows({
  onPrev,
  onNext,
  prevTitle = 'Previous Slide',
  nextTitle = 'Next Slide',
}: {
  onPrev: () => void;
  onNext: () => void;
  prevTitle?: string;
  nextTitle?: string;
}) {
  return (
    <>
      <button
        onClick={onPrev}
        className="absolute left-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-black/60 hover:bg-[#1A1C22] text-white border border-white/20 backdrop-blur-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-xl"
        title={prevTitle}
      >
        <ChevronLeft className="w-6 h-6" />
      </button>
      <button
        onClick={onNext}
        className="absolute right-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-black/60 hover:bg-[#1A1C22] text-white border border-white/20 backdrop-blur-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-xl"
        title={nextTitle}
      >
        <ChevronRight className="w-6 h-6" />
      </button>
    </>
  );
}

export function HeroSlideDots({
  count,
  currentIndex,
  onSelect,
  className = 'flex items-center gap-2 pt-3',
}: {
  count: number;
  currentIndex: number;
  onSelect: (idx: number) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, idx) => (
        <button
          key={idx}
          onClick={() => onSelect(idx)}
          className={`h-1.5 rounded-full transition-all cursor-pointer ${
            currentIndex === idx ? 'w-8 bg-[#DFFF00]' : 'w-2 bg-white/30 hover:bg-white/60'
          }`}
          aria-label={`Go to slide ${idx + 1}`}
        />
      ))}
    </div>
  );
}
