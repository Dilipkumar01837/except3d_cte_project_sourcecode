import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`forest gate can be solved and replayed at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const code = page.getByLabel('ENTER OUTPUT');
    await code.fill('5');
    await page.getByRole('button', { name: /unlock gate/i }).click();
    await expect(page.getByRole('status')).toContainText('Still locked');
    await code.fill('6');
    await page.getByRole('button', { name: /unlock gate/i }).click();
    await expect(page.getByRole('status')).toContainText('Gate unlocked');
    await expect(page.getByRole('link', { name: /continue/i })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('button', { name: 'REPLAY' }).click();
    await expect(code).toHaveValue('');
  });
}
