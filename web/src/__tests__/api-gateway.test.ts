import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminReadTable,
  deleteClubFollow,
  exchangeGoogleIdToken,
  fetchEntitlementStatus,
  postClubFollow,
  postCrashReport,
} from '@/lib/api-gateway';

describe('Go API Gateway client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('routes auth, entitlement, club follow, and crash payloads cleanly', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ session_token: 'jwt-123', profile: { id: 'u1', is_premium: true } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user_id: 'u1', is_premium: true, checked_at: '2026-11-28T00:00:00Z' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ accepted: true }), { status: 202 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const authRes = await exchangeGoogleIdToken('google-id-token');
    expect(authRes.session_token).toBe('jwt-123');

    const entRes = await fetchEntitlementStatus('jwt-123');
    expect(entRes.is_premium).toBe(true);

    await postClubFollow({ device_id: 'dev-1', club_id: 359, platform: 'web' });
    await deleteClubFollow('dev-1', 359);
    await postCrashReport({
      app_version: '1.0.0',
      version_code: 1,
      platform: 'web',
      error_type: 'TypeError',
      error_message: 'boom',
      stack_trace: 'stack',
      device_model: 'Browser',
      os_version: 'web',
    });

    const delUrl = fetchMock.mock.calls[3]?.[0] as string;
    expect(delUrl).toContain('/v1/follows?device_id=dev-1&club_id=359');
  });

  it('attaches sessionStorage bearer token for admin endpoints and surfaces error messages', async () => {
    sessionStorage.setItem('fc-admin-token', 'secret-token');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 1 }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Admin required' }), { status: 401 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const rows = await adminReadTable<{ id: number }>('worker_events', 50);
    expect(rows).toEqual([{ id: 1 }]);
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer secret-token');

    await expect(adminReadTable('app_crashes', 10)).rejects.toThrow('Admin required');
  });
});
