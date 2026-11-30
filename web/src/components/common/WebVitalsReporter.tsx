'use client';

import { useEffect } from 'react';
import { hasAnalyticsConsent, trackEvent } from '@/lib/analytics';

interface LayoutShiftEntry extends PerformanceEntry {
  value: number;
  hadRecentInput: boolean;
}

export default function WebVitalsReporter() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') return;
    if (!hasAnalyticsConsent()) return;

    const observers: PerformanceObserver[] = [];
    const observe = (type: string, cb: (list: PerformanceObserverEntryList) => void) => {
      try {
        const obs = new PerformanceObserver(cb);
        obs.observe({ type, buffered: true } as PerformanceObserverInit);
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

    return () => {
      for (const obs of observers) obs.disconnect();
    };
  }, []);

  return null;
}
