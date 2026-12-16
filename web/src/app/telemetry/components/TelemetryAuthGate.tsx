'use client';

import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, Lock, Network } from 'lucide-react';
import { ensureGoogleGsiLoaded, GOOGLE_CLIENT_ID, signInWithGoogleIdToken } from '@/lib/auth';
import { probeTailscaleAdminGateway } from '@/lib/tailscale-gateway';

interface TelemetryAuthGateProps {
  authError: string | null;
  isRefreshing: boolean;
  onAuthenticated: () => void;
}

function useGoogleAdminButton(
  buttonRef: React.RefObject<HTMLDivElement | null>,
  onAuthenticated: () => void,
  onError: (message: string | null) => void,
) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    void ensureGoogleGsiLoaded().then(() => {
      // @ts-expect-error Google Identity Services global
      const gsi = window.google?.accounts?.id;
      if (cancelled || !gsi || !buttonRef.current) return;
      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (res: { credential?: string }) => {
          if (!res.credential) return;
          try {
            onError(null);
            await signInWithGoogleIdToken(res.credential);
            onAuthenticated();
          } catch (err: unknown) {
            onError(err instanceof Error ? err.message : 'Admin sign-in failed.');
          }
        },
      });
      buttonRef.current.innerHTML = '';
      gsi.renderButton(buttonRef.current, {
        theme: 'filled_black',
        size: 'large',
        text: 'signin_with',
        shape: 'pill',
      });
    });
    return () => {
      cancelled = true;
    };
  }, [buttonRef, onAuthenticated, onError]);
}

function useTailscaleConnect(onAuthenticated: () => void, onError: (message: string | null) => void) {
  const [isChecking, setIsChecking] = useState(false);
  const connect = async () => {
    setIsChecking(true);
    onError(null);
    const connected = await probeTailscaleAdminGateway();
    setIsChecking(false);
    if (connected) {
      onAuthenticated();
    } else {
      onError('Tailscale gateway unreachable. Ensure Tailscale VPN is connected and retry.');
    }
  };
  return { isChecking, connect };
}

export function TelemetryAuthGate({
  authError,
  isRefreshing,
  onAuthenticated,
}: TelemetryAuthGateProps) {
  const [signInError, setSignInError] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  useGoogleAdminButton(googleBtnRef, onAuthenticated, setSignInError);
  const tailscale = useTailscaleConnect(onAuthenticated, setSignInError);
  const busy = tailscale.isChecking || isRefreshing;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0A0A0C] text-white flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_35%,rgba(223,255,0,0.07),transparent_70%)]"
      />
      <div
        className={`relative w-full max-w-sm overflow-hidden rounded-3xl bg-[#121316] border border-white/10 shadow-2xl p-7 space-y-6 ${busy ? 'opacity-80' : ''}`}
      >
        {busy && <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#DFFF00] to-transparent animate-pulse" />}
        <GateMark />
        <div ref={googleBtnRef} className="min-h-[44px] flex items-center justify-center" />
        <MethodRow checking={tailscale.isChecking} busy={busy} onTailscale={() => void tailscale.connect()} />
        <GateError message={signInError || authError} />
      </div>
    </div>
  );
}

function GateMark() {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="w-14 h-14 rounded-full bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center justify-center shadow-[0_0_32px_rgba(223,255,0,0.18)]">
        <Lock className="w-6 h-6 text-[#DFFF00]" />
      </div>
      <div>
        <h1 className="text-xl font-black tracking-tight text-white">Telemetry</h1>
        <p className="text-xs text-white/60">Owner only</p>
      </div>
    </div>
  );
}

function MethodRow({ checking, busy, onTailscale }: { checking: boolean; busy: boolean; onTailscale: () => void }) {
  const base =
    'min-h-12 flex items-center justify-center gap-2 rounded-xl bg-[#0A0A0C] border border-white/10 text-xs font-semibold text-white/80 hover:text-white hover:border-[#DFFF00]/40 transition-colors cursor-pointer';
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-white/40">
        <span className="h-px flex-1 bg-white/10" />
        <span>or</span>
        <span className="h-px flex-1 bg-white/10" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <a href="https://fc.dirzaaulia.com/telemetry-login" aria-label="Sign in with Cloudflare Access" title="Cloudflare Access" className={base}>
          <KeyRound className="w-4 h-4 text-[#DFFF00]" />
          <span>Cloudflare</span>
        </a>
        <button
          type="button"
          onClick={onTailscale}
          disabled={busy}
          aria-label="Connect with Tailscale"
          title="Tailscale"
          className={`${base} disabled:opacity-60`}
        >
          <Network className="w-4 h-4 text-[#38BDF8]" />
          <span>{checking ? 'Connecting' : 'Tailscale'}</span>
        </button>
      </div>
    </div>
  );
}

function GateError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl bg-[#FF2E4D]/10 border border-[#FF2E4D]/30 px-3.5 py-2.5 text-xs text-[#FF8A9B] line-clamp-3">
      {message}
    </p>
  );
}
