import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WebPitchShotLayer from '@/components/match/WebPitchShotLayer';
import { buildShotPointNodes, markerRadius, trajectoryPath, unitsPerPx } from '@/components/match/WebPitchShotNodes';
import type { WebPitchPlay } from '@/components/match/WebPitchRadar';

const plays: WebPitchPlay[] = [
  { id: 'g1', clock: "12'", type: 'Goal', type_text: 'Goal', text: 'Goal!', player: 'Striker', side: 'home', x_percent: 88, y_percent: 50, xg: 0.45 },
  { id: 's1', clock: "30'", type: 'Shot', type_text: 'Shot', text: 'Saved by keeper', side: 'away', x_percent: 20, y_percent: 40, xg: 0.08 },
  { id: 'p1', clock: "31'", type: 'Pass', type_text: 'Pass', text: 'Pass', x_percent: 50, y_percent: 50 },
];

describe('shot point nodes', () => {
  it('keeps only positioned shots and sizes markers by xG', () => {
    const nodes = buildShotPointNodes(plays, 'Home FC');
    expect(nodes.map((n) => n.play.id)).toEqual(['g1', 's1']);
    expect(nodes[0].outcome.label).toBe('Goal');
    expect(nodes[0].size).toBeGreaterThan(nodes[1].size);
    expect(markerRadius(nodes[0], true, 0.15)).toBeGreaterThan(markerRadius(nodes[0], false, 0.15));
    // Same on-screen size => larger radius in pitch units on a narrower pitch.
    expect(markerRadius(nodes[0], false, unitsPerPx(320))).toBeGreaterThan(markerRadius(nodes[0], false, unitsPerPx(700)));
    expect(trajectoryPath(nodes[0])).toMatch(/^M [\d.]+ [\d.]+ Q /);
  });

  it('fans out overlapping shots so each stays tappable', () => {
    const twin = { ...plays[0], id: 'g2' };
    const [a, b] = buildShotPointNodes([plays[0], twin], 'Home FC');
    expect(Math.hypot(a.dx - b.dx, a.dy - b.dy)).toBeGreaterThan(1);
  });
});

describe('WebPitchShotLayer', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function render(selected: WebPitchPlay | null, onSelect = vi.fn()) {
    await act(async () => {
      root.render(
        <WebPitchShotLayer plays={plays} selectedPlay={selected} onSelectPlay={onSelect} homeColor="#DFFF00" awayColor="#38BDF8" homeTeam="Home FC" />,
      );
    });
    return onSelect;
  }

  it('renders one accessible button per shot', async () => {
    await render(null);
    const buttons = container.querySelectorAll('[role="button"]');
    expect(buttons).toHaveLength(2);
    expect(buttons[buttons.length - 1].getAttribute('aria-label')).toContain('Goal, xG 0.45');
  });

  it('selects on Enter and deselects when the selected shot is activated again', async () => {
    const onSelect = await render(null);
    const goal = container.querySelector('[aria-label*="Goal"]')!;
    await act(async () => goal.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'g1' }));

    await render(plays[0], onSelect);
    const selected = container.querySelector('[aria-pressed="true"]')!;
    await act(async () => selected.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
});
