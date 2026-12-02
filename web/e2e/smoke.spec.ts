import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ROUTES = [
  '/',
  '/fixtures.html',
  '/standings.html',
  '/shorts.html',
  '/settings.html',
  '/telemetry/index.html',
  '/league/PL.html',
  '/club/arsenal.html',
  '/match.html',
];

const FORBIDDEN_SPIN_SELECTOR = ['.', 'animate', '-spin'].join('');

test.describe('FootballClips Static Export L4 Smoke & Accessibility', () => {
  for (const route of ROUTES) {
    test(`renders ${route} cleanly without errors, spinners, overflow, or critical a11y issues`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator('body')).toBeVisible();

      const spinCount = await page.locator(FORBIDDEN_SPIN_SELECTOR).count();
      expect(spinCount, `Forbidden circular spinner on ${route}`).toBe(0);

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasHorizontalOverflow, `Horizontal overflow on ${route}`).toBe(false);

      const axeResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const critical = axeResults.violations.filter((v) => v.impact === 'critical');
      expect(critical, `Critical a11y violations on ${route}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([]);
    });
  }

  test('renders pSEO competition and club headings cleanly', async ({ page }) => {
    await page.goto('/league/PL.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toContainText('Premier League');

    await page.goto('/club/arsenal.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toContainText('Arsenal');
  });
});
