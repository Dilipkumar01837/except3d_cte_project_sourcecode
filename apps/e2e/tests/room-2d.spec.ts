/**
 * Interactive 2D escape-room E2E tests.
 *
 * Proves the browser-level journey that the unit tests cannot: a world room
 * renders as a walkable 2D scene, its clue is readable, and the on-canvas
 * terminal hands off to the existing challenge player without the
 * "Challenge could not be loaded." regression on a first visit.
 */

import { expect, test } from '@playwright/test';
import { prefer2DRoom, registerAndLogin, testEmail, testUsername } from './helpers';

async function enterFirstRoom(page: import('@playwright/test').Page): Promise<string> {
  await prefer2DRoom(page);
  await registerAndLogin(page, testEmail(), testUsername());
  await page.goto('/worlds');
  await page
    .getByRole('link', { name: /view levels|enter world|continue/i })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: /level progression/i })).toBeVisible({
    timeout: 20_000,
  });
  await page
    .getByRole('link', { name: /enter room/i })
    .first()
    .click();
  await page.waitForURL(/\/worlds\/[^/]+\/rooms\/1/, { timeout: 20_000 });
  const match = /\/worlds\/([^/]+)\/rooms\//.exec(page.url());
  return match?.[1] ?? '';
}

test.describe('Interactive 2D escape room', () => {
  test('renders a room, reads the clue, and opens the challenge without a load error', async ({
    page,
  }) => {
    await enterFirstRoom(page);

    await expect(page.getByRole('img', { name: 'Your explorer' })).toBeVisible();
    await expect(page.getByRole('img', { name: /room minimap/i })).toBeVisible();
    await expect(page.getByText(/room 1 · first clearing/i)).toBeVisible();

    // Movement must not crash the scene.
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('img', { name: 'Your explorer' })).toBeVisible();

    // Read the clue: a modal with the room's hint appears.
    await page.getByRole('button', { name: /mossy stone/i }).click();
    const clueDialog = page.getByRole('dialog', { name: 'Clue' });
    await expect(clueDialog).toBeVisible();
    await clueDialog.getByRole('button', { name: /got it/i }).click();

    // The terminal starts the real challenge player.
    await page.getByRole('button', { name: /puzzle terminal/i }).click();
    await page.getByRole('button', { name: /start challenge/i }).click();
    await page.waitForURL(/\/challenges\/python-sum-two-numbers/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { name: /sum of two numbers/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.locator('.monaco-editor')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Challenge could not be loaded.')).toHaveCount(0);
  });

  test('shows a sealed terminal in a locked room instead of the editor', async ({ page }) => {
    const worldId = await enterFirstRoom(page);

    await page.goto(`/worlds/${worldId}/rooms/3`);
    await expect(page.getByRole('img', { name: 'Your explorer' })).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: /puzzle terminal/i }).click();
    await expect(page.getByText(/room sealed|you need the trail key/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /start challenge/i })).toHaveCount(0);
  });
});

test('3D room restores the avatar, accepts touch and arrow input, and saves movement', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 680, height: 480 });
  await enterFirstRoom(page);
  await page.route('**/levels/*/scene', (route) =>
    route.fulfill({
      json: {
        data: {
          definition: null,
          state: {
            playerPosition: { x: 0, y: 0, z: -1.8 },
            unlockedObjects: [],
            sceneProgress: {},
          },
        },
      },
    }),
  );
  await page.getByRole('button', { name: 'Try 3D room' }).click();
  const interact = page.getByRole('button', { name: /Talk to the Keeper/i });
  await expect(interact).toBeVisible({ timeout: 30000 });
  await interact.click();
  await expect(page.getByRole('dialog', { name: 'Puzzle terminal' })).toBeVisible();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /not yet|step back/i })
    .first()
    .click();
  const saved = page.waitForRequest(
    (req) => {
      if (!req.url().includes('/scene/state') || req.method() !== 'PUT') return false;
      const body = req.postDataJSON() as { playerPosition?: { x: number; z: number } };
      return Boolean(
        body.playerPosition && body.playerPosition.x > 0 && body.playerPosition.z > -1.8,
      );
    },
    { timeout: 60_000 },
  );
  const right = page.getByRole('button', { name: 'Move right' });
  await right.dispatchEvent('pointerdown');
  await page.keyboard.down('ArrowDown');
  try {
    const position = (await saved).postDataJSON().playerPosition as { x: number; z: number };
    expect(position.x).toBeGreaterThan(0);
    expect(position.z).toBeGreaterThan(-1.8);
  } finally {
    await page.keyboard.up('ArrowDown');
    await right.dispatchEvent('pointerup');
  }
});
