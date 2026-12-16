'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import {
  ensureGoogleGsiLoaded,
  GOOGLE_CLIENT_ID,
  signInWithGoogleIdToken,
} from '@/lib/auth';

interface TelemetryAdminAuthBannerProps {
  authError: string;
  onAuthenticated: () => void;
}

function mountGsiButton(
  el: HTMLDivElement,
  onAuthenticated: () => void,
  onError: (msg: string | null) => void,
) {
  // @ts-expect-error Google Identity Services global
  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: async (res: { credential?: string }) => {
      if (!res.credential) return;
      try {
        onError(null);
        await signInWithGoogleIdToken(res.credential);
        onAuthenticated();
      } catch (err: unknown) {
        onError(err instanceof Error ? err.message : 'Admin sign-in failed');
      }
    },
  });
  el.innerHTML = '';
  // @ts-expect-error Google Identity Services global
  window.google.accounts.id.renderButton(el, {
    theme: 'filled_black',
    size: 'medium',
    text: 'signin_with',
    shape: 'pill',
  });
}

function useGoogleAdminButton(
  onAuthenticated: () => void,
  onError: (msg: string | null) => void,
) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    void ensureGoogleGsiLoaded().then(() => {
      // @ts-expect-error Google Identity Services global
      if (!cancelled && window.google?.accounts?.id && ref.current) {
        mountGsiButton(ref.current, onAuthenticated, onError);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [onAuthenticated, onError]);

  return ref;
}

export function TelemetryAdminAuthBanner({
  authError,
  onAuthenticated,
}: TelemetryAdminAuthBannerProps) {
  const [signInError, setSignInError] = useState<string | null>(null);
  const googleBtnRef = useGoogleAdminButton(onAuthenticated, setSignInError);

  return (
    <div className="p-3.5 rounded-xl bg-[#F59E0B]/40 border border-[#F59E0B]/50 text-[#F59E0B] text-xs font-mono flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-start sm:items-center gap-2.5">
        <ShieldAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5 sm:mt-0" />
        <div className="space-y-0.5">
          <p>
            Admin Gateway session required ({authError}). Sign in with your authorized Google Admin account or Cloudflare Zero Trust Access.
          </p>
          {signInError && <p className="text-[#FF2E4D]">{signInError}</p>}
        </div>
      </div>
      <div ref={googleBtnRef} className="shrink-0" />
    </div>
  );
}
