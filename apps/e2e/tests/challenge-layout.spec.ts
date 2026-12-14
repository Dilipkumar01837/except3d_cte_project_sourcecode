import { expect, test } from '@playwright/test';
import { registerAndLogin, testEmail, testUsername } from './helpers';

test('challenge editor and hint drawer fit narrow and wide screens', async ({ page }) => {
  await registerAndLogin(page, testEmail(), testUsername());
  await page.goto('/challenges/python-sum-two-numbers');
  await expect(page.locator('.monaco-editor')).toBeVisible();
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
      .toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: 'Run tests' })).toBeVisible();
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole('button', { name: /^Hints/ }).click();
  await expect(page.getByRole('button', { name: 'Get hint' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(1);
});
