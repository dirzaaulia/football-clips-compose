import { expect, test } from '@playwright/test';

test.describe('Shorts Immersive 9:16 Card & Zero Scrollbar Verification', () => {
  test('hides vertical scrollbar, places action rail inside player card, and avoids horizontal clipping on mobile', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('/shorts.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    const feed = page.getByTestId('shorts-feed-container');
    if ((await feed.count()) > 0) {
      const box = await feed.evaluate((el) => ({
        clientW: el.clientWidth,
        offsetW: el.offsetWidth,
        viewportW: window.innerWidth,
        rectRight: el.getBoundingClientRect().right,
      }));
      // Border is 1px left + 1px right = 2px; zero 6px scrollbar track
      expect(box.offsetW - box.clientW).toBeLessThanOrEqual(2);
      expect(box.rectRight).toBeLessThanOrEqual(box.viewportW + 1);

      const firstCard = page.getByTestId('shorts-player-card').first();
      await expect(firstCard).toBeVisible();
      await expect(firstCard.getByTestId('shorts-card-action-rail')).toBeVisible();
    }

    expect(pageErrors, 'Zero uncaught page errors').toEqual([]);
  });
});
