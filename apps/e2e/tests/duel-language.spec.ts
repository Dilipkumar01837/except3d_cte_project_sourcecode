import { test, expect } from '@playwright/test';
import { registerAndLogin, testEmail, testUsername } from './helpers';

test('lobby shows the server message when grading goes offline', async ({ page }) => {
  await registerAndLogin(page, testEmail(), testUsername());
  const message = 'Grading for this challenge is temporarily unavailable.';
  await page.route('**/api/v1/duels', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fulfill({
      status: 422,
      json: {
        success: false,
        error: { code: 'LANGUAGE_UNAVAILABLE', message, available: ['PYTHON'] },
      },
    });
  });
  await page.goto('/duels');
  await page.getByRole('button', { name: /open match/i }).click();
  await expect(page.getByText(message, { exact: true })).toBeVisible();
});
