'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { hasAnalyticsConsent } from '@/lib/analytics';

export const ADSENSE_CLIENT_ID = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || 'ca-pub-6717632447198427';
export const ADSENSE_DEFAULT_SLOT = '5616816386';

/**
 * Manual display slots stay off while the site is under AdSense review, to avoid a
 * "Valuable inventory: No content" rejection. Auto Ads from the head script handles
 * evaluation; flip this to re-enable the in-feed, leaderboard and fixtures slots.
 */
export const MANUAL_AD_SLOTS_ENABLED = false;

type AdsWindow = Window & { adsbygoogle?: unknown[] };

function isLocalHost(): boolean {
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

/** Requests a fill for one <ins class="adsbygoogle"> element; returns true once it has been pushed. */
export function pushAdSenseSlot(ins: HTMLModElement | null): boolean {
  if (!ins || ins.getAttribute('data-adsbygoogle-status')) return false;
  try {
    const win = window as AdsWindow;
    win.adsbygoogle = win.adsbygoogle || [];
    win.adsbygoogle.push({});
    return true;
  } catch {
    return false;
  }
}

/** Pushes a manual slot once, when manual slots are enabled, the user is not Pro and consent is granted. */
export function useManualAdSlot(hasPro: boolean, slotId: string): RefObject<HTMLModElement | null> {
  const insRef = useRef<HTMLModElement>(null);
  const isPushed = useRef(false);

  useEffect(() => {
    if (!MANUAL_AD_SLOTS_ENABLED || hasPro || isPushed.current) return;
    if (process.env.NEXT_PUBLIC_ADSENSE_ENABLED !== 'true' || !hasAnalyticsConsent() || isLocalHost()) return;
    isPushed.current = pushAdSenseSlot(insRef.current);
  }, [hasPro, slotId]);

  return insRef;
}
