'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { MatchRecord } from '@/lib/database';
import { FilterOption } from '@/lib/middleware-highlights';
import FloatingActionControls from '@/components/feed/FloatingActionControls';

const VideoPlayerSideSheet = dynamic(() => import('@/components/player/VideoPlayerSideSheet'), { ssr: false });
const FilterSideSheet = dynamic(() => import('@/components/filter/FilterSideSheet'), { ssr: false });
const MyClubsModal = dynamic(() => import('@/components/clubs/MyClubsModal'), { ssr: false });
const SpoilerEducationDialog = dynamic(() => import('@/components/spoiler/SpoilerEducationDialog'), { ssr: false });

interface HomeModalsAndOverlaysProps {
  currentMatch: MatchRecord | null;
  isSideSheetOpen: boolean;
  onClosePlayer: () => void;
  matches: MatchRecord[];
  onSelectMatch: (match: MatchRecord) => void;
  isFilterOpen: boolean;
  onCloseFilter: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  availableLeagues: FilterOption[];
  selectedLeagues: string[];
  onToggleLeague: (league: string) => void;
  onResetFilters: () => void;
  displayedMatchesCount: number;
  isMyClubsModalOpen: boolean;
  onCloseMyClubs: () => void;
  showEducation: boolean;
  onCloseEducation: () => void;
  activeFilterCount: number;
  onOpenFilter: () => void;
}

export default function HomeModalsAndOverlays({
  currentMatch,
  isSideSheetOpen,
  onClosePlayer,
  matches,
  onSelectMatch,
  isFilterOpen,
  onCloseFilter,
  searchQuery,
  onSearchChange,
  availableLeagues,
  selectedLeagues,
  onToggleLeague,
  onResetFilters,
  displayedMatchesCount,
  isMyClubsModalOpen,
  onCloseMyClubs,
  showEducation,
  onCloseEducation,
  activeFilterCount,
  onOpenFilter,
}: HomeModalsAndOverlaysProps) {
  return (
    <>
      <VideoPlayerSideSheet
        match={currentMatch}
        isOpen={isSideSheetOpen}
        onClose={onClosePlayer}
        relatedMatches={matches}
        onSelectMatch={onSelectMatch}
      />
      <FilterSideSheet
        isOpen={isFilterOpen}
        onClose={onCloseFilter}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        availableLeagues={availableLeagues}
        selectedLeagues={selectedLeagues}
        onToggleLeague={onToggleLeague}
        onReset={onResetFilters}
        matchesFound={displayedMatchesCount}
      />
      <MyClubsModal isOpen={isMyClubsModalOpen} onClose={onCloseMyClubs} />
      <SpoilerEducationDialog isOpen={showEducation} onClose={onCloseEducation} />
      <FloatingActionControls activeFilterCount={activeFilterCount} onOpenFilter={onOpenFilter} />
    </>
  );
}
