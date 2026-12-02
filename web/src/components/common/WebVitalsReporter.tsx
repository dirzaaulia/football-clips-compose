'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { hasAnalyticsConsent, trackEvent } from '@/lib/analytics';

interface LayoutShiftEntry extends PerformanceEntry {
  value: number;
  hadRecentInput: boolean;
}

interface EventTimingEntry extends PerformanceEntry {
  duration: number;
  interactionId?: number;
}

function subscribeConsent(cb: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('fc-consent-changed', cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener('fc-consent-changed', cb);
    window.removeEventListener('storage', cb);
  };
}

export default function WebVitalsReporter() {
  const consented = useSyncExternalStore(subscribeConsent, () => hasAnalyticsConsent(), () => false);

  useEffect(() => {
    if (!consented || typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;

    const observers: PerformanceObserver[] = [];
    const observe = (type: string, cb: (list: PerformanceObserverEntryList) => void, opts?: Record<string, unknown>) => {
      try {
        const obs = new PerformanceObserver(cb);
        obs.observe({ type, buffered: true, ...opts } as PerformanceObserverInit);
        observers.push(obs);
      } catch {
        // Unsupported entryType in browser
      }
    };

    observe('largest-contentful-paint', (list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1];
      if (last) void trackEvent('web_vital', { metric: 'LCP', value: Math.round(last.startTime) });
    });

    observe('layout-shift', (list) => {
      let cls = 0;
      for (const entry of list.getEntries() as LayoutShiftEntry[]) {
        if (!entry.hadRecentInput) cls += entry.value;
      }
      if (cls > 0.05) void trackEvent('web_vital', { metric: 'CLS', value: Number(cls.toFixed(4)) });
    });

    observe('paint', (list) => {
      const fcp = list.getEntries().find((e) => e.name === 'first-contentful-paint');
      if (fcp) void trackEvent('web_vital', { metric: 'FCP', value: Math.round(fcp.startTime) });
    });

    observe('event', (list) => {
      let maxInp = 0;
      for (const entry of list.getEntries() as EventTimingEntry[]) {
        if ((entry.interactionId ?? 0) > 0 && entry.duration > maxInp) {
          maxInp = entry.duration;
        }
      }
      if (maxInp > 0) void trackEvent('web_vital', { metric: 'INP', value: Math.round(maxInp) });
    }, { durationThreshold: 40 });

    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav && nav.responseStart > 0) {
      void trackEvent('web_vital', { metric: 'TTFB', value: Math.round(nav.responseStart) });
    }

    return () => {
      for (const obs of observers) obs.disconnect();
    };
  }, [consented]);

  return null;
}
