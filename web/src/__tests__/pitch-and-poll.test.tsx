import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mapPitchCoordinates, resolveShotOutcome } from '@/components/match/WebPitchShotMapOverlay';
import MatchFanPollCard from '@/components/match/MatchFanPollCard';

describe('2D Pitch coordinates & Fan Poll rollback integrity', () => {
  const originalFetch = globalThis.fetch;
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    globalThis.fetch = originalFetch;
  });

  it('maps half-pitch coordinates into SVG [50..105] window without double transform', () => {
    const rightAttack = mapPitchCoordinates(88, 50, true);
    const leftAttackMirrored = mapPitchCoordinates(12, 50, true);
    expect(rightAttack.ox).toBeCloseTo(leftAttackMirrored.ox, 3);
    expect(rightAttack.ox).toBeGreaterThan(85);
    expect(rightAttack.ox).toBeLessThan(104);

    const outcome = resolveShotOutcome({
      id: '1', clock: "90+4'", type: 'Goal', type_text: 'Goal', text: 'Late winner',
      x_percent: 90, y_percent: 50,
    });
    expect(outcome.label).toBe('Goal');
  });

  it('rolls back optimistic fan poll vote and shows error when backend rejects submission', async () => {
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') return Promise.resolve(new Response('fail', { status: 503 }));
      return Promise.resolve(
        new Response(
          JSON.stringify({
            match_id: 101,
            home_votes: 10, draw_votes: 2, away_votes: 8, total_votes: 20,
            home_pct: 50, draw_pct: 10, away_pct: 40, motm_candidates: [],
          }),
          { status: 200 },
        ),
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await act(async () => {
      root.render(<MatchFanPollCard matchId="101" homeName="Arsenal" awayName="Chelsea" />);
    });

    await vi.waitFor(() => expect(container.textContent).toContain('20 votes'));

    const arsenalBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Arsenal'),
    );
    expect(arsenalBtn).toBeDefined();

    await act(async () => {
      arsenalBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    await vi.waitFor(() => expect(container.querySelector('[role="alert"]')).not.toBeNull());
    expect(container.textContent).toContain('20 votes');
    expect(localStorage.getItem('fc_poll_vote_101')).toBeNull();
  });
});
