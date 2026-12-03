import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`forest gate can be solved and replayed at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const code = page.getByLabel('Gate code');
    await code.fill('5');
    await code.press('Enter');
    await expect(page.getByRole('status').filter({ hasText: 'Still locked' })).toBeVisible();
    await code.fill('6');
    await code.press('Enter');
    await expect(page.getByRole('heading', { name: 'Passage unlocked' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create a player profile' })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(
      await page
        .locator('.quest-stage img')
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    ).toBe(480);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('button', { name: 'Replay puzzle' }).click();
    await expect(code).toHaveValue('');
  });
}
