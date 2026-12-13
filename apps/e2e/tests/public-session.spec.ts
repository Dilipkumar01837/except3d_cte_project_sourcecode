import { expect, test } from '@playwright/test';

test('an expired persisted session stays on the public homepage without player requests', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'auth-store',
      JSON.stringify({
        state: {
          accessToken: 'expired-token',
          isAuthenticated: true,
          user: { id: 'expired-user' },
        },
        version: 0,
      }),
    );
  });
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: {} }));
  const authenticatedRequests: string[] = [];
  page.on('request', (request) => {
    if (/\/api\/v1\/(player|telemetry)\//.test(request.url()))
      authenticatedRequests.push(request.url());
  });
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem('auth-store') ?? '{}') as {
          state?: { accessToken?: string | null };
        };
        return saved.state?.accessToken;
      }),
    )
    .toBeNull();
  await expect(page).toHaveURL(/\/$/);
  expect(authenticatedRequests).toEqual([]);
});

for (const path of ['/', '/login', '/register', '/leaderboard', '/worlds']) {
  test('signed-out console stays clean at ' + path, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('response', (response) => {
      if (new URL(response.url()).origin === new URL(page.url()).origin && response.status() >= 400)
        errors.push(response.url());
    });
    page.on('request', (request) => {
      if (/\/api\/v1\/(player|telemetry)\//.test(request.url())) errors.push(request.url());
    });
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
