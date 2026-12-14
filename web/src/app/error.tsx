'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

function useNoIndexWhileMounted(error: Error) {
  useEffect(() => {
    console.error('Next.js Client Runtime Exception:', error);

    const existing = document.querySelector('meta[name="robots"]');
    const prevContent = existing?.getAttribute('content') ?? null;
    let createdMeta: HTMLMetaElement | null = null;

    if (existing) {
      existing.setAttribute('content', 'noindex, nofollow');
    } else {
      createdMeta = document.createElement('meta');
      createdMeta.name = 'robots';
      createdMeta.content = 'noindex, nofollow';
      document.head.appendChild(createdMeta);
    }
    window.dispatchEvent(new Event('fc-noindex-changed'));

    return () => {
      if (createdMeta) {
        createdMeta.remove();
      } else if (existing && prevContent !== null) {
        existing.setAttribute('content', prevContent);
      }
      window.dispatchEvent(new Event('fc-noindex-changed'));
    };
  }, [error]);
}

export default function ErrorBoundary({ error, reset }: ErrorProps) {
  useNoIndexWhileMounted(error);

  return (
    <div
      data-fc-noindex="true"
      className="min-h-[70vh] max-w-xl mx-auto px-4 flex flex-col items-center justify-center text-center select-none py-16 space-y-6"
    >
      <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-500/10">
        <AlertTriangle className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <span className="text-xs font-tech font-bold uppercase tracking-widest text-amber-400">
          Something Went Wrong
        </span>
        <h1 className="font-scoreboard text-2xl sm:text-4xl uppercase tracking-wider text-white">
          We Hit a Snag
        </h1>
        <p className="text-xs sm:text-sm text-[#A1A1AA] font-tech leading-relaxed max-w-md mx-auto">
          This page could not load right now. Try again, or head back to the latest highlights.
        </p>
      </div>

      <ErrorActions reset={reset} />
    </div>
  );
}

function ErrorActions({ reset }: { reset: () => void }) {
  return (
    <div className="flex items-center justify-center gap-3 font-tech pt-2">
      <button
        onClick={reset}
        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#DFFF00] hover:bg-[#cbe800] text-[#0A0A0C] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(223,255,0,0.25)] cursor-pointer min-h-[48px]"
      >
        <RotateCcw className="w-4 h-4" />
        <span>Try Again</span>
      </button>
      <Link
        href="/"
        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer min-h-[48px]"
      >
        <Home className="w-4 h-4" />
        <span>Home Highlights</span>
      </Link>
    </div>
  );
}
