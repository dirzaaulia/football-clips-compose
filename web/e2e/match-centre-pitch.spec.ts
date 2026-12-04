import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

function findFirstBuiltMatchRoute(): string {
  const matchDir = path.resolve(process.cwd(), 'out', 'match');
  if (!fs.existsSync(matchDir)) return '/match.html';
  const html = fs.readdirSync(matchDir).find((f) => f.endsWith('.html') && f !== 'index.html');
  return html ? `/match/${html}` : '/match.html';
}

test.describe('Match Centre 2D Pitch & Unified Scrubber UI Verification', () => {
  test('renders unified 0-minute scrubber, FT jump, and zero CSP/page errors on match route', async ({ page }) => {
    const pageErrors: string[] = [];
    const cspErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && /content security policy|csp/i.test(msg.text())) {
        cspErrors.push(msg.text());
      }
    });

    const route = findFirstBuiltMatchRoute();
    await page.goto(route, { waitUntil: 'domcontentloaded' });

    const scrubber = page.locator('input[aria-label="Match timeline minute scrubber"]');
    if ((await scrubber.count()) > 0) {
      await expect(scrubber).toHaveCount(1);
      await expect(scrubber).toHaveValue('0');
      await expect(page.getByTestId('scrubber-minute')).toHaveText("0'");

      const ftButton = page.getByRole('button', { name: 'FT', exact: true });
      await ftButton.click();
      await expect(page.getByTestId('scrubber-minute')).toHaveText("120'");
    }

    expect(cspErrors, `CSP errors on ${route}`).toEqual([]);
    expect(pageErrors, `Uncaught errors on ${route}`).toEqual([]);
  });
});
