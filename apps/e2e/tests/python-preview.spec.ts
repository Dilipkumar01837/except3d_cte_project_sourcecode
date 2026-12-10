import { expect, test } from '@playwright/test';
import { registerAndLogin, setEditorCode, testEmail, testUsername } from './helpers';

test('Python Run falls back to isolated example execution when the hosted runner is offline', async ({
  page,
}) => {
  await registerAndLogin(page, testEmail(), testUsername());
  await page.route('**/challenges/*/runs', (route) =>
    route.fulfill({ status: 502, json: { error: { code: 'RUNNER_UNAVAILABLE' } } }),
  );
  await page.goto('/challenges/python-sum-two-numbers');
  await setEditorCode(page, 'import math\na, b = map(int, input().split())\nprint(a+b)');
  await page.getByRole('button', { name: 'Run tests' }).click();
  await expect(page.getByText(/Browser preview.*ACCEPTED/)).toBeVisible({ timeout: 30000 });
});

test('reloading retains a Python draft and Stop ends a browser preview', async ({ page }) => {
  await registerAndLogin(page, testEmail(), testUsername());
  await page.route('**/challenges/*/runs', (route) => route.fulfill({ status: 503, body: '' }));
  await page.goto('/challenges/python-sum-two-numbers');
  const sound = page.getByRole('button', { name: 'Game sound' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await setEditorCode(page, 'while True: pass');
  await page.reload();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.monaco-editor')).toContainText(/while\s*True:\s*pass/);
  await page.getByRole('button', { name: 'Run tests' }).click();
  await page.getByRole('button', { name: 'Stop preview' }).click();
  await expect(page.getByText('Preview stopped.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run tests' })).toBeEnabled();
});
