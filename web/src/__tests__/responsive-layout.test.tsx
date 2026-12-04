import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CookieConsentBanner from '@/components/common/CookieConsentBanner';
import SettingsHubCards from '@/components/info/SettingsHubCards';
import { clearFavoritesAction, toggleFavoriteClubAction } from '@/hooks/useMyClubs';
import { hasStoredConsent } from '@/lib/consent';

describe('Cookie Consent Mode v2 & Settings A11y switches', () => {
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
  });

  it('grants & revokes Google Consent Mode v2 and exposes Cookie Settings trigger', async () => {
    const gtagMock = vi.fn();
    (window as unknown as { gtag?: typeof gtagMock }).gtag = gtagMock;

    await act(async () => {
      root.render(
        <>
          <CookieConsentBanner />
          <SettingsHubCards onOpenMyClubs={vi.fn()} />
        </>,
      );
    });

    expect(hasStoredConsent()).toBe(false);
    const cookieBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Cookie Settings',
    );
    expect(cookieBtn).toBeDefined();

    await act(async () => {
      cookieBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const acceptBtn = await vi.waitFor(() => {
      const btn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Accept All',
      );
      expect(btn).toBeDefined();
      return btn!;
    });

    await act(async () => {
      acceptBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(hasStoredConsent()).toBe(true);
    expect(gtagMock).toHaveBeenCalledWith(
      'consent',
      'update',
      expect.objectContaining({ analytics_storage: 'granted' }),
    );

    await act(async () => {
      cookieBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const rejectBtn = await vi.waitFor(() => {
      const btn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Essential Only',
      );
      expect(btn).toBeDefined();
      return btn!;
    });

    await act(async () => {
      rejectBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(hasStoredConsent()).toBe(false);
    expect(gtagMock).toHaveBeenCalledWith(
      'consent',
      'update',
      expect.objectContaining({ analytics_storage: 'denied' }),
    );
  });

  it('renders Settings preferences using semantic role=switch buttons when favorite clubs exist', async () => {
    clearFavoritesAction();
    await act(async () => {
      root.render(<SettingsHubCards onOpenMyClubs={vi.fn()} />);
    });
    expect(container.querySelectorAll('button[role="switch"]').length).toBe(1);

    await act(async () => {
      toggleFavoriteClubAction('359');
    });
    const switches = container.querySelectorAll('button[role="switch"]');
    expect(switches.length).toBeGreaterThanOrEqual(5);
    expect(switches[0].getAttribute('aria-checked')).not.toBeNull();
    clearFavoritesAction();
  });
});
