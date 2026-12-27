'use client';

import React from 'react';
import HighlightCardSkeleton from '@/components/feed/HighlightCardSkeleton';
import { ChevronDown } from 'lucide-react';

interface InfiniteScrollSentinelProps {
  loadingMore: boolean;
  hasMore: boolean;
  hasMatches: boolean;
  initialLoading: boolean;
  onLoadMore: () => void;
}

export default function InfiniteScrollSentinel({
  loadingMore,
  hasMore,
  hasMatches,
  initialLoading,
  onLoadMore,
}: InfiniteScrollSentinelProps) {
  if (initialLoading || (!loadingMore && (!hasMore || !hasMatches))) {
    return null;
  }

  return (
    <div className="pt-2 pb-4 space-y-4">
      {loadingMore && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <HighlightCardSkeleton key={`more-skeleton-${i}`} />
          ))}
        </div>
      )}
      {hasMore && !loadingMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#121316] hover:bg-[#1A1C22] border border-white/15 hover:border-[#DFFF00]/50 text-xs font-tech font-bold uppercase tracking-wider text-white hover:text-[#DFFF00] inline-flex items-center gap-2 transition-all cursor-pointer"
          >
            <span>Load More Highlights</span>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
