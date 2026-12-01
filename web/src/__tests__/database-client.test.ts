import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createReadOnlyPostgrestClient } from '@/lib/database-client';
import { escapePostgrestFilter } from '@/lib/database';

describe('createReadOnlyPostgrestClient & query escaping', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('builds PostgREST SELECT queries with exact count and orders cleanly', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify([{ id: '1', status: 'FINISHED' }]), {
        status: 200,
        headers: { 'content-range': '0-0/42' },
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = createReadOnlyPostgrestClient('https://edge.fc.dirzaaulia.com');
    const res = await client
      .from('matches')
      .select('id,status', { count: 'exact' })
      .eq('competition_id', 'PL')
      .in('status', ['FINISHED', 'AWARDED'])
      .not('highlight_video_id', 'is', null)
      .order('utc_date', { ascending: false })
      .range(0, 19);

    expect(res.error).toBeNull();
    expect(res.count).toBe(42);
    expect(res.data).toHaveLength(1);

    const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain('/rest/v1/matches?');
    expect(calledUrl).toContain('competition_id=eq.PL');
    expect(calledUrl).toContain('order=utc_date.desc');
    expect((init.headers as Record<string, string>).Prefer).toBe('count=exact');
  });

  it('treats maybeSingle 406 empty result as null data without error and supports rpc', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 406 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ ok: true }]), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const client = createReadOnlyPostgrestClient('https://edge.fc.dirzaaulia.com');
    const single = await client.from('matches').select('*').eq('id', 9999).maybeSingle();
    expect(single.error).toBeNull();
    expect(single.data).toBeNull();

    const rpcRes = await client.rpc('get_catalog_highlights_grouped', { p_season: 2026 });
    expect(rpcRes.error).toBeNull();
    expect(rpcRes.data).toEqual([{ ok: true }]);
  });

  it('strips PostgREST operator metacharacters in escapePostgrestFilter', () => {
    expect(escapePostgrestFilter('Arsenal,is.null().*%\\ ')).toBe('Arsenalisnull');
  });
});
