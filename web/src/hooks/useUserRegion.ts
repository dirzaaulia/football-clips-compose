'use client';

import { useState, useEffect } from 'react';
import { API_GATEWAY_URL } from '@/lib/site-config';

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'Asia/Jakarta': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Pontianak': 'ID',
  'Asia/Jayapura': 'ID',
  'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Bangkok': 'TH',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Europe/London': 'GB',
  'Europe/Madrid': 'ES',
  'Europe/Berlin': 'DE',
  'Europe/Paris': 'FR',
  'Europe/Rome': 'IT',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Sao_Paulo': 'BR',
  'Australia/Sydney': 'AU',
};

let cachedCountry: string | null = null;

function inferOfflineCountry(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      return TIMEZONE_TO_COUNTRY[tz];
    }
    const locale = typeof navigator !== 'undefined' ? navigator.language : '';
    const parts = locale.split('-');
    if (parts.length > 1 && /^[A-Za-z]{2}$/.test(parts[1])) {
      return parts[1].toUpperCase();
    }
  } catch {
    // Ignore environment detection errors
  }
  return null;
}

export function useUserRegion(): { country: string | null; isLoading: boolean } {
  const [country, setCountry] = useState<string | null>(cachedCountry);
  const [isLoading, setIsLoading] = useState<boolean>(!cachedCountry);

  useEffect(() => {
    if (cachedCountry) return;
    let isMounted = true;

    async function detectCountry() {
      try {
        const stored = typeof window !== 'undefined' ? sessionStorage.getItem('fc_user_country') : null;
        if (stored && /^[A-Z]{2}$/.test(stored)) {
          cachedCountry = stored;
          if (isMounted) {
            setCountry(stored);
            setIsLoading(false);
          }
          return;
        }

        const res = await fetch(`${API_GATEWAY_URL}/v1/geo`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as { country?: string | null };
          const code = typeof data?.country === 'string' ? data.country.toUpperCase().trim() : '';
          if (/^[A-Z]{2}$/.test(code)) {
            cachedCountry = code;
            if (typeof window !== 'undefined') sessionStorage.setItem('fc_user_country', code);
            if (isMounted) {
              setCountry(code);
              setIsLoading(false);
            }
            return;
          }
        }
      } catch {
        // Fall through to timezone/locale inference without hardcoding any country
      }

      const inferred = inferOfflineCountry();
      if (inferred) cachedCountry = inferred;
      if (isMounted) {
        setCountry(inferred);
        setIsLoading(false);
      }
    }

    const timer = setTimeout(() => {
      void detectCountry();
    }, 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, []);

  return { country, isLoading };
}
