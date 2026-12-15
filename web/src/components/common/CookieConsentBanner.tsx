'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ShieldCheck, X } from 'lucide-react';
import { CONSENT_STORAGE_KEY, hasStoredConsent, updateGoogleConsentMode } from '@/lib/consent';

const AUTO_OPEN_DELAY_MS = 2500;

function hasTcfCmp(): boolean {
  return typeof (window as unknown as { __tcfapi?: unknown }).__tcfapi === 'function';
}

/**
 * Opens the banner on first visit. It waits until the page has loaded and settled so the
 * banner never competes with page content for Largest Contentful Paint or blocks hydration.
 * It also opens on demand from the "cookie settings" link in the footer.
 */
function useConsentBannerVisibility() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onOpenSettings = () => setVisible(true);
    window.addEventListener('fc-open-cookie-settings', onOpenSettings);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let removeLoadListener: (() => void) | null = null;
    try {
      updateGoogleConsentMode(hasStoredConsent());
      // Yield initial auto-open if Google AdSense / TCF v2.2 CMP manages EEA/UK consent
      if (!hasTcfCmp() && !localStorage.getItem(CONSENT_STORAGE_KEY)) {
        const showSoon = () => {
          timer = setTimeout(() => setVisible(true), AUTO_OPEN_DELAY_MS);
        };
        if (document.readyState === 'complete') {
          showSoon();
        } else {
          window.addEventListener('load', showSoon, { once: true });
          removeLoadListener = () => window.removeEventListener('load', showSoon);
        }
      }
    } catch {
      // LocalStorage unavailable
    }
    return () => {
      window.removeEventListener('fc-open-cookie-settings', onOpenSettings);
      if (timer) clearTimeout(timer);
      removeLoadListener?.();
    };
  }, []);

  return [visible, setVisible] as const;
}

function storeChoice(value: 'accepted' | 'dismissed') {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, value);
  } catch {
    // ignore
  }
  updateGoogleConsentMode(value === 'accepted');
}

function BannerHeader({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center justify-center text-[#DFFF00] shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <span className="text-xs font-bold text-white font-tech uppercase tracking-wider">
          Privacy &amp; Cookie Consent
        </span>
      </div>
      <button
        onClick={onDismiss}
        className="text-white/40 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
        title="Dismiss banner"
        aria-label="Dismiss banner"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

function BannerActions({ onDismiss, onAccept }: { onDismiss: () => void; onAccept: () => void }) {
  return (
    <div className="flex items-center justify-end gap-2 pt-1 font-tech">
      <button
        onClick={onDismiss}
        className="px-3 py-1.5 rounded-xl text-xs text-white/60 hover:text-white bg-white/5 border border-white/10 transition-colors cursor-pointer"
      >
        Essential Only
      </button>
      <button
        onClick={onAccept}
        className="px-4 py-1.5 rounded-xl text-xs font-bold text-[#0A0A0C] bg-[#DFFF00] hover:bg-[#cbe800] shadow-[0_0_12px_rgba(223,255,0,0.3)] transition-all cursor-pointer"
      >
        Accept All
      </button>
    </div>
  );
}

export default function CookieConsentBanner() {
  const [visible, setVisible] = useConsentBannerVisibility();

  const choose = (value: 'accepted' | 'dismissed') => {
    storeChoice(value);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <aside
      aria-label="Privacy and Cookie Consent"
      className="fixed bottom-4 right-4 z-50 max-w-sm sm:max-w-md w-[calc(100%-2rem)] bg-[#121316]/95 border border-white/15 backdrop-blur-lg rounded-2xl p-4 shadow-[0_10px_35px_rgba(0,0,0,0.6)] space-y-3 select-none animate-in fade-in slide-in-from-bottom-3 duration-300"
    >
      <BannerHeader onDismiss={() => choose('dismissed')} />
      <p className="text-xs text-[#A1A1AA] leading-relaxed font-tech">
        We use necessary cookies, anonymous analytics, and advertising cookies to ensure site functionality, deliver live match stats, and support free sports coverage. Read our{' '}
        <Link href="/privacy" className="text-[#DFFF00] underline underline-offset-2 hover:text-white font-bold">
          Privacy Policy
        </Link>
        .
      </p>
      <BannerActions onDismiss={() => choose('dismissed')} onAccept={() => choose('accepted')} />
    </aside>
  );
}
