import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasAnalyticsConsent, trackEvent } from '@/lib/analytics';

describe('Privacy-first analytics consent gating', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('blocks analytics network dispatches until cookie consent is accepted', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 202 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    expect(hasAnalyticsConsent()).toBe(false);
    await trackEvent('highlight_play', { video_id: 'abc' });
    expect(fetchMock).not.toHaveBeenCalled();

    localStorage.setItem('fc-cookie-consent-v1', 'rejected');
    expect(hasAnalyticsConsent()).toBe(false);
    await trackEvent('highlight_play', { video_id: 'abc' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('dispatches anonymized events to Go API Gateway once consent is accepted', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: true }), { status: 202 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    localStorage.setItem('fc-cookie-consent-v1', 'accepted');

    expect(hasAnalyticsConsent()).toBe(true);
    await trackEvent('highlight_play', { match_id: '401841330' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/v1/analytics/events');
    expect(String(init.body)).toContain('highlight_play');
  });
});
