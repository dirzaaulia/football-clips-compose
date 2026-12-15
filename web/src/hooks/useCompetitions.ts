'use client';

import { useState, useEffect } from 'react';
import { toDarkThemeLogo } from '@/lib/theme-logo';

export interface Competition {
  name: string;
  shortName?: string;
  leagueId: number | null;
  countryCode: string | null;
  competitionId: string | null;
  logo: string;
  type?: 'league' | 'hybrid' | 'cup' | 'international';
}

interface DynamicCompetitionDto {
  id: string;
  name: string;
  short_name: string;
  country_code: string | null;
  emblem_url: string | null;
  emblem_dark_url?: string | null;
  league_id: number | null;
  type?: 'league' | 'hybrid' | 'cup' | 'international';
}

const CACHE_KEY = 'fc_cached_dynamic_competitions_v7';

export function useCompetitions() {
  const [competitions, setCompetitions] = useState<Competition[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
          }
        }
      } catch {
        // Ignored
      }
    }
    return [
      {
        name: 'All Competitions',
        shortName: 'All Leagues',
        leagueId: null,
        countryCode: null,
        competitionId: 'ALL',
        logo: '',
      },
      {
        name: 'All International Tournaments',
        shortName: "Int'l",
        leagueId: null,
        countryCode: null,
        competitionId: 'INTL',
        logo: '',
        type: 'international',
      },
    ];
  });

  useEffect(() => {
    let isCancelled = false;

    async function fetchCompetitions() {
      try {
        const res = await fetch('/api/competitions');
        if (!res.ok) return;
        const data: DynamicCompetitionDto[] = await res.json();
        if (isCancelled || !Array.isArray(data) || data.length === 0) return;

        const allLeaguesOption: Competition = {
          name: 'All Competitions',
          shortName: 'All Leagues',
          leagueId: null,
          countryCode: null,
          competitionId: 'ALL',
          logo: '',
        };

        const intlOption: Competition = {
          name: 'All International Tournaments',
          shortName: "Int'l",
          leagueId: null,
          countryCode: null,
          competitionId: 'INTL',
          logo: '',
          type: 'international',
        };

        const mapped: Competition[] = [
          allLeaguesOption,
          intlOption,
          ...data.map((c) => ({
            name: c.name,
            shortName: c.short_name || c.name,
            leagueId: c.league_id,
            countryCode: c.country_code,
            competitionId: c.id,
            logo: toDarkThemeLogo(c.emblem_dark_url || c.emblem_url),
            type: c.type || 'league',
          })),
        ];

        setCompetitions(mapped);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(mapped));
          } catch {
            // Storage quota ignore
          }
        }
      } catch {
        // Keep existing fallback
      }
    }

    fetchCompetitions();
    return () => {
      isCancelled = true;
    };
  }, []);

  return competitions;
}

const COMPETITION_ALIAS_MAP: Record<string, string> = {
  pl: 'premier league',
  epl: 'premier league',
  'premier league': 'premier league',
  'english premier league': 'premier league',
  pd: 'la liga',
  'la liga': 'la liga',
  laliga: 'la liga',
  'primera division': 'la liga',
  'primera división': 'la liga',
  'spanish primera division': 'la liga',
  cl: 'uefa champions league',
  ucl: 'uefa champions league',
  'champions league': 'uefa champions league',
  'uefa champions league': 'uefa champions league',
  acl: 'afc champions league elite',
  'acl elite': 'afc champions league elite',
  'afc champions league': 'afc champions league elite',
  'afc champions league elite': 'afc champions league elite',
  acl2: 'afc champions league two',
  'acl two': 'afc champions league two',
  'afc champions league two': 'afc champions league two',
  'afc champions league 2': 'afc champions league two',
  eng2: 'efl championship',
  elc: 'efl championship',
  championship: 'efl championship',
  'efl championship': 'efl championship',
  'english league championship': 'efl championship',
  el: 'uefa europa league',
  uel: 'uefa europa league',
  'europa league': 'uefa europa league',
  'uefa europa league': 'uefa europa league',
  ecl: 'uefa conference league',
  uecl: 'uefa conference league',
  'conference league': 'uefa conference league',
  'uefa conference league': 'uefa conference league',
  'uefa europa conference league': 'uefa conference league',
  sa: 'serie a',
  'serie a': 'serie a',
  'italian serie a': 'serie a',
  bra: 'brasileirao serie a',
  brasileirao: 'brasileirao serie a',
  'brasileirão': 'brasileirao serie a',
  'brasileirao serie a': 'brasileirao serie a',
  'brasileirão série a': 'brasileirao serie a',
  'brazilian serie a': 'brasileirao serie a',
  bl1: 'bundesliga',
  bundesliga: 'bundesliga',
  'german bundesliga': 'bundesliga',
  fl1: 'ligue 1',
  'ligue 1': 'ligue 1',
  'french ligue 1': 'ligue 1',
  efl: 'carabao cup',
  'efl cup': 'carabao cup',
  'carabao cup': 'carabao cup',
  ppl: 'liga portugal',
  'liga portugal': 'liga portugal',
  'primeira liga': 'liga portugal',
  spl: 'saudi pro league',
  'saudi pro': 'saudi pro league',
  'saudi pro league': 'saudi pro league',
  'saudi professional league': 'saudi pro league',
  mls: 'mls',
  'major league soccer': 'mls',
  ded: 'eredivisie',
  ed: 'eredivisie',
  eredivisie: 'eredivisie',
  fac: 'fa cup',
  'fa cup': 'fa cup',
  cdr: 'copa del rey',
  'copa del rey': 'copa del rey',
  dfb: 'dfb-pokal',
  'dfb-pokal': 'dfb-pokal',
  'dfb pokal': 'dfb-pokal',
  cit: 'coppa italia',
  'coppa italia': 'coppa italia',
  lib: 'conmebol libertadores',
  libertadores: 'conmebol libertadores',
  'copa libertadores': 'conmebol libertadores',
  'conmebol libertadores': 'conmebol libertadores',
  sud: 'conmebol sudamericana',
  sudamericana: 'conmebol sudamericana',
  'copa sudamericana': 'conmebol sudamericana',
  'conmebol sudamericana': 'conmebol sudamericana',
  rec: 'conmebol recopa',
  recopa: 'conmebol recopa',
  'recopa sudamericana': 'conmebol recopa',
  'conmebol recopa': 'conmebol recopa',
  idn: 'bri super league (liga indonesia)',
  'liga indonesia': 'bri super league (liga indonesia)',
  'bri liga 1': 'bri super league (liga indonesia)',
  'bri super league': 'bri super league (liga indonesia)',
  'bri super league (liga indonesia)': 'bri super league (liga indonesia)',
};

export function normalizeCompetitionAlias(name: string): string {
  const normalized = name.toLowerCase().trim();
  return COMPETITION_ALIAS_MAP[normalized] || normalized;
}

export function isLeagueMatch(target?: string | null, candidate?: string | null): boolean {
  if (!target || !candidate) return false;
  const t = target.toLowerCase().trim();
  const c = candidate.toLowerCase().trim();
  if (t === c) return true;
  return normalizeCompetitionAlias(t) === normalizeCompetitionAlias(c);
}
