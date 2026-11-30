'use client';

import React, { RefObject } from 'react';
import HighlightCardSkeleton from '@/components/feed/HighlightCardSkeleton';

interface InfiniteScrollSentinelProps {
  sentinelRef: RefObject<HTMLDivElement | null>;
  loadingMore: boolean;
  hasMore: boolean;
  hasMatches: boolean;
  initialLoading: boolean;
}

export default function InfiniteScrollSentinel({
  sentinelRef,
  loadingMore,
}: InfiniteScrollSentinelProps) {
  return (
    <>
      {loadingMore && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 my-6 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <HighlightCardSkeleton key={`more-skeleton-${i}`} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="py-6 flex flex-col items-center justify-center">
        {loadingMore && (
          <div className="flex items-center gap-2 text-xs text-[#DFFF00] font-tech font-bold animate-pulse">
            <span className="flex items-end gap-0.5 h-3.5">
              <span className="w-1 h-2 bg-[#DFFF00] rounded-full" />
              <span className="w-1 h-3.5 bg-[#DFFF00] rounded-full" />
              <span className="w-1 h-2.5 bg-[#DFFF00] rounded-full" />
            </span>
            <span>Fetching more highlights...</span>
          </div>
        )}
      </div>
    </>
  );
}
