import { describe, expect, it } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import GlassLogoBadge from '@/components/common/GlassLogoBadge';

describe('GlassLogoBadge 500-dark crest fallback', () => {
  it('tries /500-dark/ first, falls back to /500/ on error, and then initial letter if both fail', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <GlassLogoBadge
          src="https://a.espncdn.com/i/teamlogos/soccer/500/388.png"
          alt="Coventry City"
          size={32}
        />,
      );
    });

    const firstImg = container.querySelector('img');
    expect(firstImg?.getAttribute('src')).toBe('https://a.espncdn.com/i/teamlogos/soccer/500-dark/388.png');

    act(() => {
      firstImg?.dispatchEvent(new Event('error', { bubbles: true }));
    });

    const fallbackImg = container.querySelector('img');
    expect(fallbackImg?.getAttribute('src')).toBe('https://a.espncdn.com/i/teamlogos/soccer/500/388.png');

    act(() => {
      fallbackImg?.dispatchEvent(new Event('error', { bubbles: true }));
    });

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('C');

    act(() => {
      root.unmount();
    });
    container.remove();
  });
});
