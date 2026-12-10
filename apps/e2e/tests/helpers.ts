/**
 * E2E test helpers — shared utilities for game-client and admin tests.
 *
 * Never hard-code real user IDs or credentials in committed code.
 * Test users are created dynamically with unique timestamps.
 */

import type { Page } from '@playwright/test';

// ─── Unique test data generators ─────────────────────────────────

const ts = () => Date.now().toString(36);

export function testEmail(): string {
  return `e2e_${ts()}@test.invalid`;
}

export function testUsername(): string {
  // max 20 chars, only letters/numbers/underscores
  return `e2e_${ts().slice(-8)}`;
}

export const TEST_PASSWORD = 'E2eTest123!';
export const GAME_CLIENT_URL = process.env['E2E_CLIENT_URL'] ?? 'http://localhost:5173';
export const ADMIN_URL = process.env['E2E_ADMIN_URL'] ?? 'http://localhost:5174';
// Derived from the API port rather than hard-coded, so the suite follows the
// server instead of silently probing a port nothing is listening on.
const API_BASE = process.env['E2E_API_BASE_URL'] ?? 'http://localhost:3000';
export const API_URL = `${API_BASE}/api/v1`;

// ─── Game-client helpers ──────────────────────────────────────────

/** Register a new player account through the UI and land on /dashboard. */
export async function registerAndLogin(
  page: Page,
  email: string,
  username: string,
  password = TEST_PASSWORD,
): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('College name', { exact: true }).fill('Test College');
  await page.getByLabel('Stream / branch', { exact: true }).fill('CSE');
  await page.getByLabel('Year of study', { exact: true }).selectOption('2');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await page.waitForURL('/dashboard', { timeout: 15_000 });
}

/**
 * Select the 2D room renderer for this page.
 *
 * The escape room defaults to the 3D scene and remembers the choice in
 * `cte:3d-room`. The 2D-room specs (explorer avatar, minimap, on-canvas objects)
 * only exist in the `RoomCanvas` renderer, so they opt into it the same way the
 * in-app "Use 2D room" toggle does, rather than depending on the default.
 */
export async function prefer2DRoom(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('cte:3d-room', 'off');
    } catch {
      // localStorage unavailable — the room still renders in its default mode.
    }
  });
}

/** Login an existing player through the UI. */
export async function loginPlayer(
  page: Page,
  email: string,
  password = TEST_PASSWORD,
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL('/dashboard', { timeout: 15_000 });
}

/**
 * Replace the full contents of the Monaco editor with `code`.
 *
 * `keyboard.insertText` is used rather than `type` so the text is inserted
 * verbatim: `type` fires keydown per character, which makes Monaco auto-close
 * brackets and quotes and corrupts pasted code. Single-line solutions keep the
 * suite independent of newline/auto-indent behaviour.
 */
export async function setEditorCode(page: Page, code: string): Promise<void> {
  const editor = page.locator('.monaco-editor').first();
  await editor.waitFor({ state: 'visible', timeout: 20_000 });
  // Click the visible editor to focus Monaco's hidden input. The textarea
  // itself is 1px/clipped and never reports as visible, so it cannot be
  // clicked directly.
  await editor.locator('.view-lines').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.insertText(code);
}

/** Logout via the navigation profile dropdown. */
export async function logout(page: Page): Promise<void> {
  // Open profile dropdown and click Log out
  await page.getByRole('button', { name: /account menu/i }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  // Confirm the logout dialog
  await page.getByRole('button', { name: 'Log out' }).last().click();
  await page.waitForURL('/', { timeout: 10_000 });
}

// ─── Admin helpers ────────────────────────────────────────────────

/** Login to the admin dashboard directly via the admin API. */
export async function adminLogin(
  page: Page,
  adminEmail: string,
  adminPassword: string,
): Promise<void> {
  await page.goto(`${ADMIN_URL}/login`);
  await page.getByLabel('Email').fill(adminEmail);
  await page.getByLabel('Password').fill(adminPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL(`${ADMIN_URL}/`, { timeout: 15_000 });
}

// ─── API helpers (direct calls, bypass UI) ───────────────────────

export interface ApiPlayer {
  accessToken: string;
  userId: string;
  username: string;
}

/** Create a player directly via API (faster than UI for setup/teardown). */
export async function createPlayerViaApi(
  request: {
    post: (url: string, opts: { data: unknown }) => Promise<{ json: () => Promise<unknown> }>;
  },
  email: string,
  username: string,
  password = TEST_PASSWORD,
): Promise<ApiPlayer> {
  const res = await request.post(`${API_URL}/auth/register`, {
    data: { collegeName: 'Test College', stream: 'CSE', email, username, password },
  });
  const body = (await res.json()) as {
    data: { accessToken: string; user: { id: string; username: string } };
  };
  return {
    accessToken: body.data.accessToken,
    userId: body.data.user.id,
    username: body.data.user.username,
  };
}
