import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { decodeGoogleJwt, signInWithGoogleIdToken } from '@/lib/auth';

function encodeBase64Url(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj), 'utf-8').toString('base64url');
}

describe('Web Google Auth & Go Gateway session management', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('decodes valid JWT payloads and returns null on malformed tokens', () => {
    const payload = encodeBase64Url({
      sub: 'sub-42',
      email: 'fan@example.com',
      name: 'Fan User',
      picture: 'https://example.com/a.png',
    });
    const decoded = decodeGoogleJwt(`hdr.${payload}.sig`);
    expect(decoded?.sub).toBe('sub-42');
    expect(decoded?.email).toBe('fan@example.com');
    expect(decodeGoogleJwt('invalid-token')).toBeNull();
  });

  it('exchanges Google ID token and persists session state', async () => {
    const payload = encodeBase64Url({ sub: 'sub-42', email: 'fan@example.com', name: 'Fan' });
    const token = `hdr.${payload}.sig`;
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          session_token: 'gw-jwt-token',
          profile: { id: 'sub-42', email: 'fan@example.com', display_name: 'Fan', is_premium: true },
        }),
        { status: 200 },
      ),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const eventSpy = vi.fn();
    window.addEventListener('fc-auth-state-changed', eventSpy);

    const user = await signInWithGoogleIdToken(token);
    expect(user?.is_premium).toBe(true);
    expect(localStorage.getItem('fc-auth-session')).toBe('gw-jwt-token');
    expect(localStorage.getItem('fc-auth-user')).toContain('sub-42');
    expect(eventSpy).toHaveBeenCalledTimes(1);
    window.removeEventListener('fc-auth-state-changed', eventSpy);
  });
});
