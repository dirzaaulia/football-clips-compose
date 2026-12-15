'use client';

import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, Lock, Network, RefreshCw, ShieldCheck } from 'lucide-react';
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

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-white flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg rounded-3xl bg-[#121316] border border-white/10 shadow-2xl p-6 sm:p-8 space-y-6">
        <AuthGateIntro />
        <AuthMethodGrid
          checking={tailscale.isChecking}
          busy={tailscale.isChecking || isRefreshing}
          onTailscale={() => void tailscale.connect()}
        />
        {(authError || signInError) && (
          <div className="rounded-xl bg-rose-950/40 border border-rose-800/50 px-3.5 py-2.5 text-xs text-rose-200 font-mono">
            {signInError || authError}
          </div>
        )}
        <AuthGateFooter buttonRef={googleBtnRef} isRefreshing={isRefreshing} onRetry={onAuthenticated} />
      </div>
    </div>
  );
}

function AuthGateIntro() {
  return (
    <div className="flex items-start gap-4">
      <div className="w-12 h-12 rounded-2xl bg-[#DFFF00]/10 border border-[#DFFF00]/30 flex items-center justify-center shrink-0">
        <Lock className="w-6 h-6 text-[#DFFF00]" />
      </div>
      <div className="space-y-1">
        <p className="text-xs font-mono uppercase tracking-widest text-[#DFFF00]">
          FC Operations
        </p>
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
          Admin Telemetry Access
        </h1>
        <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
          Sign in via Cloudflare Zero Trust, connect over Tailscale mesh, or use an authorized Google Admin account.
        </p>
      </div>
    </div>
  );
}

function AuthMethodGrid({ checking, busy, onTailscale }: { checking: boolean; busy: boolean; onTailscale: () => void }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
      <a
        href="https://fc.dirzaaulia.com/telemetry-login"
        className="text-left rounded-xl bg-[#0A0A0C] border border-white/10 hover:border-amber-400/50 p-3.5 space-y-1 transition-colors block"
      >
        <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
          <KeyRound className="w-3.5 h-3.5 shrink-0" />
          <span>CF Zero Trust</span>
        </div>
        <p className="text-xs text-white/65">Cloudflare Access OTP via fc.dirzaaulia.com</p>
      </a>
      <button
        type="button"
        onClick={onTailscale}
        disabled={busy}
        className="text-left rounded-xl bg-[#0A0A0C] border border-white/10 hover:border-emerald-400/50 p-3.5 space-y-1 transition-colors cursor-pointer disabled:opacity-60"
      >
        <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
          <Network className="w-3.5 h-3.5 shrink-0" />
          <span>{checking ? 'Connecting Tailscale...' : 'Connect via Tailscale'}</span>
        </div>
        <p className="text-xs text-white/65">Direct mesh auto-unlock via Oracle Tailnet</p>
      </button>
      <div className="rounded-xl bg-[#0A0A0C] border border-white/10 p-3.5 space-y-1">
        <div className="flex items-center gap-1.5 text-sky-400 font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Google Admin</span>
        </div>
        <p className="text-xs text-white/65">Allowlisted owner session verification</p>
      </div>
    </div>
  );
}

interface AuthGateFooterProps {
  buttonRef: React.RefObject<HTMLDivElement | null>;
  isRefreshing: boolean;
  onRetry: () => void;
}

function AuthGateFooter({ buttonRef, isRefreshing, onRetry }: AuthGateFooterProps) {
  return (
    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10">
      <div ref={buttonRef} className="min-h-[40px] flex items-center" />
      <button
        type="button"
        onClick={onRetry}
        disabled={isRefreshing}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1C22] hover:bg-white/10 text-xs font-semibold text-white border border-white/15 transition-colors cursor-pointer disabled:opacity-50"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>{isRefreshing ? 'Checking...' : 'Retry Session Check'}</span>
      </button>
    </div>
  );
}
