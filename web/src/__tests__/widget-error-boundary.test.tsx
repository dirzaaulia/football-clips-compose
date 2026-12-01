import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WidgetErrorBoundary from '@/components/common/WidgetErrorBoundary';

function BuggyWidget({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Simulated chart crash');
  }
  return <div>Widget Ready</div>;
}

describe('WidgetErrorBoundary isolation and retry recovery', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    container.remove();
    vi.restoreAllMocks();
  });

  it('renders fallback message on error and recovers when Retry is clicked', async () => {
    const root = createRoot(container);
    let throwFlag = true;

    await act(async () => {
      root.render(
        <WidgetErrorBoundary title="Tactical Chart Unavailable">
          <BuggyWidget shouldThrow={throwFlag} />
        </WidgetErrorBoundary>,
      );
    });

    expect(container.textContent).toContain('Tactical Chart Unavailable');
    const retryBtn = container.querySelector('button');
    expect(retryBtn).not.toBeNull();

    throwFlag = false;
    await act(async () => {
      root.render(
        <WidgetErrorBoundary title="Tactical Chart Unavailable">
          <BuggyWidget shouldThrow={false} />
        </WidgetErrorBoundary>,
      );
      retryBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    expect(container.textContent).toContain('Widget Ready');
    await act(async () => {
      root.unmount();
    });
  });
});
