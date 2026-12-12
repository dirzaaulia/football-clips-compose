import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_GATEWAY_URL, TAILSCALE_GATEWAY_URL } from '@/lib/site-config';
import {
  getAdminGatewayBaseUrl,
  isUsingTailscaleGateway,
  probeTailscaleAdminGateway,
} from '@/lib/tailscale-gateway';

describe('Telemetry Admin Gateway routing priority', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    window.history.replaceState({}, '', '/');
  });

  it('prefers direct API gateway when an admin bearer session exists', () => {
    sessionStorage.setItem('fc-admin-token', 'google-admin-jwt');
    expect(isUsingTailscaleGateway()).toBe(false);
    expect(getAdminGatewayBaseUrl()).toBe(API_GATEWAY_URL);
  });

  it('probes Tailscale using telemetry_state table endpoint and switches admin base URL on 200', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('[]', { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const ok = await probeTailscaleAdminGateway();
    expect(ok).toBe(true);
    expect(isUsingTailscaleGateway()).toBe(true);
    expect(getAdminGatewayBaseUrl()).toBe(TAILSCALE_GATEWAY_URL);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `${TAILSCALE_GATEWAY_URL}/v1/admin/table/telemetry_state?limit=1`,
    );
  });
});
