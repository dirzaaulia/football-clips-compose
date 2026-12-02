import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasAnalyticsConsent, reportWebError, trackEvent, trackSignIn } from '@/lib/analytics';

describe('Privacy-first analytics, crash consent gating & PII stripping', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('blocks analytics and crash reporting until cookie consent is accepted', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 202 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    expect(hasAnalyticsConsent()).toBe(false);
    await trackEvent('highlight_play', { video_id: 'abc' });
    reportWebError('WindowError', 'Boom');
    expect(fetchMock).not.toHaveBeenCalled();

    localStorage.setItem('fc-cookie-consent-v1', 'dismissed');
    reportWebError('WindowError', 'Boom');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('dispatches anonymized telemetry & strips raw email PII on trackSignIn after consent', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: true }), { status: 202 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    localStorage.setItem('fc-cookie-consent-v1', 'accepted');

    trackSignIn('user_42');
    reportWebError('UnhandledRejection', 'Network blip');

    await vi.waitFor(() => {
      const payloads = fetchMock.mock.calls.map(([, init]) => String((init as RequestInit)?.body || ''));
      expect(payloads.some((b) => b.includes('sign_in_success'))).toBe(true);
      expect(payloads.some((b) => b.includes('Network blip'))).toBe(true);
    });

    const payloads = fetchMock.mock.calls.map(([, init]) => String((init as RequestInit)?.body || ''));
    expect(payloads.some((b) => b.includes('@'))).toBe(false);
  });
});
