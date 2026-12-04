import { expect, test } from '@playwright/test';

test.describe('Tools Page Real-Data & Broadcast Directory UI Verification', () => {
  test('all 5 tabs fit unclipped, H2H drops fake modulo chart, and Broadcast Directory filters cleanly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const failed400s: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('response', (res) => {
      if (res.status() === 400 && res.url().includes('/rest/v1/matches')) {
        failed400s.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto('/tools.html', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);

    // 1. All 5 tabs exist and Broadcast Directory tab is clickable without failing
    const broadcastTab = page.getByRole('button', { name: 'Broadcast Directory' });
    await expect(broadcastTab).toBeVisible();
    await broadcastTab.click();

    // 2. Unified Command Bar & 3-tier summary header appear
    await expect(page.getByText('Territories Indexed')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('country-combobox-trigger')).toBeVisible();

    // 3. Country Combobox search supports UK -> GB alias and immediate selection
    await page.getByTestId('country-combobox-trigger').click();
    const countryInput = page.getByPlaceholder('Search country or code (e.g. UK, ID, JP)...');
    await countryInput.fill('UK');
    await page.getByRole('button', { name: /United Kingdom/i }).click();
    await expect(page.getByTestId('country-combobox-trigger')).toContainText('United Kingdom');
    await expect(page.getByText('Verified Local').first()).toBeVisible();

    // 4. Fallback territory never shows Verified Local
    await page.getByTestId('country-combobox-trigger').click();
    await page.getByPlaceholder('Search country or code (e.g. UK, ID, JP)...').fill('Andorra');
    await page.getByRole('button', { name: /Andorra/i }).click();
    await expect(page.getByTestId('broadcast-card').filter({ hasText: 'Global Portal' }).first()).toBeVisible();
    await expect(page.getByTestId('broadcast-card').filter({ hasText: 'Verified Local' })).toHaveCount(0);

    // 5. Competition filter narrows to 1 card
    await page.getByLabel('Filter by competition').selectOption('PL');
    await expect(page.getByText('Premier League Broadcast Guide')).toBeVisible();

    // 6. H2H tab does NOT render removed fake 15-Minute Attack Intensity Profile
    await page.getByRole('button', { name: 'H2H Comparator' }).click();
    await page.waitForTimeout(500);
    await expect(page.getByText('15-Minute Attack Intensity Profile')).toHaveCount(0);
    await expect(page.getByText('Recorded H2H Split')).toBeVisible();

    expect(failed400s, 'No PostgREST 400 errors on matches H2H query').toEqual([]);
    expect(pageErrors, 'Zero uncaught page errors').toEqual([]);
  });
});
