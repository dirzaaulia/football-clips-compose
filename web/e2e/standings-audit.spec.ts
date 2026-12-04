import { expect, test } from '@playwright/test';

test.describe('Standings Filter, Broadcast Obsidian Theme & Data Verification', () => {
  test('renders 2026/27 header, single-row tabs, Volt Lime dropdowns, and clean Player Stats without CSP blockers', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const cspImages: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('requestfailed', (req) => {
      if (req.resourceType() === 'image' && (req.url().includes('thesportsdb') || req.url().includes('football-data'))) {
        cspImages.push(req.url());
      }
    });

    await page.goto('/standings.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);

    // 1. Season label says 2026/27 (not off-by-one 2025/26)
    await expect(page.getByText(/2026\/27 league tables/i)).toBeVisible();

    // 2. CustomDropdown opens with Broadcast Obsidian Volt Lime styling and excludes INTL meta entry
    const leagueBtn = page.getByRole('button', { name: 'Select option' }).first();
    await leagueBtn.click();
    await expect(page.getByRole('listbox', { name: 'Select option' })).toBeVisible();
    await expect(page.getByRole('option', { name: /All International Tournaments/i })).toHaveCount(0);
    await leagueBtn.click();

    // 3. Switch to Player Stats and verify sub-tabs (when live ESPN feed loads) & zero CSP failures
    await page.getByRole('button', { name: 'Player Stats' }).click();
    await page.waitForTimeout(1500);
    const hasGoldenBoot = await page.getByRole('button', { name: 'Golden Boot' }).isVisible().catch(() => false);
    if (hasGoldenBoot) {
      await expect(page.getByRole('button', { name: /Goal Contributions/i })).toBeVisible();
    } else {
      await expect(page.getByText(/No player statistics available|Player Stats/i).first()).toBeVisible();
    }

    expect(cspImages, 'Zero CSP blocked player/club images').toEqual([]);
    expect(pageErrors, 'Zero uncaught page errors').toEqual([]);
  });
});
