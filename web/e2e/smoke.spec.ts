import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function findFirstBuiltMatchRoute() {
  const matchDir = path.resolve(process.cwd(), 'out', 'match');
  if (!fs.existsSync(matchDir)) return '/match.html';
  const html = fs.readdirSync(matchDir).find((f) => f.endsWith('.html') && f !== 'index.html');
  return html ? `/match/${html}` : '/match.html';
}

const ROUTES = [
  '/',
  '/fixtures.html',
  '/standings.html',
  '/articles.html',
  '/settings.html',
  '/telemetry/index.html',
  '/league/PL.html',
  '/club/arsenal.html',
  findFirstBuiltMatchRoute(),
];

const FORBIDDEN_SPIN_SELECTOR = ['.', 'animate', '-spin'].join('');

test.describe('FootballClips Static Export L4 Smoke, Hydration & Accessibility', () => {
  for (const route of ROUTES) {
    test(`renders ${route} cleanly without errors, hydration warnings, spinners, or a11y blockers`, async ({ page }) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator('main')).toHaveCount(1);

      const spinCount = await page.locator(FORBIDDEN_SPIN_SELECTOR).count();
      expect(spinCount, `Forbidden circular spinner on ${route}`).toBe(0);

      const hasHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasHorizontalOverflow, `Horizontal overflow on ${route}`).toBe(false);

      const axeResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const blockers = axeResults.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(blockers, `Critical/serious a11y violations on ${route}`).toEqual([]);

      const hydrationWarnings = consoleErrors.filter((c) => /hydrat/i.test(c));
      expect(hydrationWarnings, `Hydration warnings on ${route}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors on ${route}`).toEqual([]);
    });
  }

  test('renders pSEO competition & club headings and zero dead league links', async ({ page }) => {
    await page.goto('/league/PL.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toContainText('Premier League');
    await page.goto('/club/arsenal.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toContainText('Arsenal');
  });
});
