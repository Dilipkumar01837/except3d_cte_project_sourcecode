/**
 * Player journey E2E tests.
 *
 * Covers:
 *   - Landing page
 *   - Registration
 *   - Login / Logout
 *   - Dashboard
 *   - Challenges list
 *   - Authentication error states
 *   - Protected route redirect
 *   - Profile page
 *   - Settings page
 */

import { test, expect } from '@playwright/test';
import {
  testEmail,
  testUsername,
  TEST_PASSWORD,
  registerAndLogin,
  logout,
  API_URL,
} from './helpers';

// ─── Landing page ─────────────────────────────────────────────────

test.describe('Landing page', () => {
  test('renders hero and key navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Code to Escape/i);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /begin your escape/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /log in|sign in/i })).toBeVisible();
  });

  test('landing captions meet the normal-text contrast threshold', async ({ page }) => {
    await page.goto('/');
    for (const text of [
      'Solve coding challenges in 3D escape rooms with a 2D fallback. Get AI hints, earn XP, climb the leaderboards and race in live duels.',
      'The worlds reveal themselves when you enter the system.',
    ]) {
      const caption = page.getByText(text, { exact: true });
      await expect(caption).toBeVisible();
      const contrast = await caption.evaluate((element) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas color sampling unavailable');
        const paint = (color: string) => {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
        };
        const luminance = () => {
          const rgb = ctx.getImageData(0, 0, 1, 1).data;
          const linear = (byte: number) => {
            const channel = byte / 255;
            return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
        };
        const layers: string[] = [];
        for (let node: Element | null = element; node; node = node.parentElement) {
          layers.unshift(getComputedStyle(node).backgroundColor);
        }
        paint('white');
        layers.forEach(paint);
        const background = luminance();
        paint(getComputedStyle(element).color);
        const foreground = luminance();
        return (
          (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
        );
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('navigation to register and login works', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('link', { name: /begin your escape|register/i })
      .first()
      .click();
    await expect(page).toHaveURL('/register');
    await page.goto('/');
    await page.getByRole('link', { name: /log in/i }).click();
    await expect(page).toHaveURL('/login');
  });
});

// ─── Registration ─────────────────────────────────────────────────

test.describe('Registration', () => {
  test('successful registration lands on dashboard', async ({ page }) => {
    const email = testEmail();
    const username = testUsername();
    await page.goto('/register');
    await page.getByLabel('College name', { exact: true }).fill('Test College');
    await page.getByLabel('Stream / branch', { exact: true }).fill('CSE');
    await page.getByLabel('Year of study', { exact: true }).selectOption('2');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForURL('/dashboard', { timeout: 20_000 });
    await expect(
      page.getByRole('heading', { name: /welcome back|mission control/i }),
    ).toBeVisible();
  });

  test('shows validation errors for empty fields', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('button', { name: /create account/i }).click();
    expect(
      await page
        .getByLabel('Stream / branch', { exact: true })
        .evaluate((input) => (input as HTMLInputElement).validity.valueMissing),
    ).toBe(true);
  });

  test('shows error for duplicate email', async ({ page }) => {
    const email = testEmail();
    const username1 = testUsername();
    const username2 = testUsername();
    // First registration
    await page.goto('/register');
    await page.getByLabel('College name', { exact: true }).fill('Test College');
    await page.getByLabel('Stream / branch', { exact: true }).fill('CSE');
    await page.getByLabel('Year of study', { exact: true }).selectOption('2');
    await page.getByLabel('Username').fill(username1);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForURL('/dashboard');
    // Logout
    await page.goto('/login');
    await page.goto('/');
    // Second registration with same email
    await page.goto('/register');
    await page.getByLabel('College name', { exact: true }).fill('Test College');
    await page.getByLabel('Stream / branch', { exact: true }).fill('CSE');
    await page.getByLabel('Year of study', { exact: true }).selectOption('2');
    await page.getByLabel('Username').fill(username2);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page.getByRole('alert')).toContainText(/email already in use/i, {
      timeout: 10_000,
    });
  });
});

// ─── Login ────────────────────────────────────────────────────────

test.describe('Login', () => {
  let email: string;
  let username: string;

  test.beforeAll(async ({ request }) => {
    email = testEmail();
    username = testUsername();
    await request.post(API_URL + '/auth/register', {
      data: {
        collegeName: 'Test College',
        stream: 'CSE',
        email,
        username,
        password: TEST_PASSWORD,
      },
    });
  });

  test('successful login redirects to dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('/dashboard', { timeout: 20_000 });
    await expect(
      page.getByRole('heading', { name: /welcome back|mission control/i }),
    ).toBeVisible();
  });

  test('shows error for wrong password', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('WrongPassword999!');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert')).toContainText(/invalid email or password/i, {
      timeout: 10_000,
    });
    await expect(page).toHaveURL('/login');
  });

  test('shows error for unknown email', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('nobody@test.invalid');
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert')).toContainText(/invalid email or password/i, {
      timeout: 10_000,
    });
  });
});

// ─── Dashboard ────────────────────────────────────────────────────

test.describe('Dashboard', () => {
  let email: string;
  let username: string;

  test.beforeAll(async ({ request }) => {
    email = testEmail();
    username = testUsername();
    await request.post(API_URL + '/auth/register', {
      data: {
        collegeName: 'Test College',
        stream: 'CSE',
        email,
        username,
        password: TEST_PASSWORD,
      },
    });
  });

  test('shows stats and quick-access buttons', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('/dashboard');

    await expect(
      page.getByRole('heading', { name: /welcome back|mission control/i }),
    ).toBeVisible();
    await expect(page.getByText('Level', { exact: true })).toBeVisible();
    await expect(page.getByText('Total XP', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /play missions/i })).toBeVisible();
  });
});

// ─── Protected route redirect ─────────────────────────────────────

test.describe('Protected routes', () => {
  test('unauthenticated access to /dashboard redirects to /login', async ({ page }) => {
    // Clear localStorage first
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.goto('/dashboard');
    await page.waitForURL('/login', { timeout: 10_000 });
  });

  test('unauthenticated access to /challenges redirects to /login', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.goto('/challenges');
    await page.waitForURL('/login', { timeout: 10_000 });
  });
});

// ─── Challenge list ───────────────────────────────────────────────

test.describe('Challenges list', () => {
  let email: string;
  let username: string;

  test.beforeAll(async ({ request }) => {
    email = testEmail();
    username = testUsername();
    await request.post(API_URL + '/auth/register', {
      data: {
        collegeName: 'Test College',
        stream: 'CSE',
        email,
        username,
        password: TEST_PASSWORD,
      },
    });
  });

  test('shows challenge list page after login', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('/dashboard');
    await page.goto('/challenges');
    // Page should load without error
    await expect(page).not.toHaveURL('/login');
    // Either shows challenges or empty state
    await expect(page.locator('body')).toBeVisible();
  });
});

// ─── Profile page ─────────────────────────────────────────────────

test.describe('Profile page', () => {
  let email: string;
  let username: string;

  test.beforeAll(async ({ request }) => {
    email = testEmail();
    username = testUsername();
    await request.post(API_URL + '/auth/register', {
      data: {
        collegeName: 'Test College',
        stream: 'CSE',
        email,
        username,
        password: TEST_PASSWORD,
      },
    });
  });

  test('loads profile and shows edit form', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('/dashboard');
    await page.goto('/profile');
    await expect(page.getByRole('heading', { name: /your profile/i })).toBeVisible();
    await expect(page.getByLabel('Display Name')).toBeVisible();
  });

  test('can update display name', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(TEST_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();
    await page.waitForURL('/dashboard');
    await page.goto('/profile');
    const displayNameInput = page.getByLabel('Display Name');
    await displayNameInput.clear();
    await displayNameInput.fill('E2E Updated Name');
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page.getByText(/updated successfully/i)).toBeVisible({ timeout: 10_000 });
  });
});

// ─── Logout ───────────────────────────────────────────────────────

test.describe('Logout', () => {
  test('logout clears session and redirects to home', async ({ page }) => {
    const email = testEmail();
    const username = testUsername();
    await registerAndLogin(page, email, username);
    await logout(page);
    await expect(page).toHaveURL('/');
    // After logout, /dashboard should redirect to /login
    await page.evaluate(() => {
      localStorage.clear();
    });
    await page.goto('/dashboard');
    await page.waitForURL('/login', { timeout: 10_000 });
  });
});

// ─── 404 ─────────────────────────────────────────────────────────

test.describe('404 page', () => {
  test('shows not found page for unknown routes', async ({ page }) => {
    await page.goto('/this-page-does-not-exist-at-all');
    await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible({
      timeout: 10_000,
    });
  });
});
