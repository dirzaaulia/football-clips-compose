'use client';

import { useEffect, useState } from 'react';

let cachedProbeResult: boolean | null = null;
let cachedProbeExpiresAt = 0;
let inflightProbe: Promise<boolean> | null = null;

async function probeAdSenseBlocked(): Promise<boolean> {
  if (cachedProbeResult !== null && Date.now() < cachedProbeExpiresAt) return cachedProbeResult;
  if (inflightProbe) return inflightProbe;
  inflightProbe = (async () => {
    try {
      await fetch('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', {
        method: 'HEAD',
        mode: 'no-cors',
        cache: 'no-store',
        signal: AbortSignal.timeout(2_500),
      });
      cachedProbeResult = false;
      cachedProbeExpiresAt = Date.now() + 60_000;
    } catch {
      cachedProbeResult = true;
      cachedProbeExpiresAt = Date.now() + 30_000;
    } finally {
      inflightProbe = null;
    }
    return cachedProbeResult ?? false;
  })();
  return inflightProbe;
}

export function useAdBlockDetector(): boolean {
  const [isAdBlocked, setIsAdBlocked] = useState<boolean>(cachedProbeResult === true);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    void probeAdSenseBlocked().then((blocked) => {
      if (active) setIsAdBlocked(blocked);
    });
    return () => {
      active = false;
    };
  }, []);

  return isAdBlocked;
}
