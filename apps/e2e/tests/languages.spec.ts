import { expect, test } from '@playwright/test';
import { registerAndLogin, testEmail, testUsername } from './helpers';
test('Python-only availability disables Java and C++ and allows a run', async ({ page }) => {
  await registerAndLogin(page, testEmail(), testUsername());
  const failures: string[] = [];
  await page.route('**/api/v1/challenges/languages', async (route) => {
    await route.fulfill({ json: { data: { available: ['PYTHON'], unavailable: [] } } });
  });
  await page.route('**/api/v1/challenges/python-sum-two-numbers', async (route) => {
    const response = await route.fetch();
    const json = (await response.json()) as {
      data: { challenge: { supportedLanguages: string[] } };
    };
    const challenge = json.data.challenge;
    challenge.supportedLanguages = ['JAVA', 'CPP', 'PYTHON'];
    await route.fulfill({ response, json });
  });
  const draft = await page.evaluate(() => {
    const { state } = JSON.parse(localStorage.getItem('auth-store') ?? '{}') as {
      state: { user: { id: string } };
    };
    const key = 'cte:draft:' + state.user.id + ':python-sum-two-numbers:JAVA';
    localStorage.setItem(key, 'saved Java');
    return key;
  });
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url());
  });
  page.on('requestfailed', (r) => {
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') failures.push(r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(m.text());
  });
  await page.goto('/challenges/python-sum-two-numbers');
  const select = page.getByRole('combobox', { name: 'Language' });
  await expect(select).toHaveValue('PYTHON');
  for (const lang of ['JAVA', 'CPP'])
    await expect(select.locator('option[value=' + lang + ']')).toBeDisabled();
  await page.locator('.monaco-editor').first().click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('print(sum(map(int,input().split())))');
  const result = page.waitForResponse((r) => r.url().endsWith('/runs'));
  await page.getByRole('button', { name: 'Run tests' }).click();
  const body = (await (await result).json()) as { data: { run: { results: unknown[] } } };
  expect(body.data.run.results.length).toBeGreaterThan(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), draft)).toBe('saved Java');
  expect(failures).toEqual([]);
});
