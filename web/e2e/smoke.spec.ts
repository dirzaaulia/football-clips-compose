import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ROUTES = ['/', '/fixtures.html', '/standings.html', '/shorts.html', '/settings.html', '/telemetry/index.html'];

test.describe('FootballClips Static Export L4 Smoke & Accessibility', () => {
  for (const route of ROUTES) {
    test(`renders ${route} without uncaught errors or critical a11y issues`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();

      const axeResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const critical = axeResults.violations.filter((v) => v.impact === 'critical');
      expect(critical, `Critical a11y violations on ${route}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([]);
    });
  }
});
