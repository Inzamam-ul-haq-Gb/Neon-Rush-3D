import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'PLAY NOW' })).toBeVisible();
});

test('menu navigation selects a car, track, and difficulty', async ({ page }) => {
  await page.getByRole('button', { name: 'Garage' }).click();
  await expect(page.getByText('GARAGE', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Phantom R' }).click();
  await page.getByRole('button', { name: 'Nova X9' }).click();
  await expect(page.getByRole('button', { name: /UNLOCK/ })).toBeVisible();
  await page.getByRole('button', { name: 'Phantom R' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('Phantom R', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Tracks' }).click();
  await page.getByRole('button', { name: 'Tropical Coast' }).click();
  await page.getByRole('button', { name: 'Hard (1.35x)' }).click();
  await page.getByRole('button', { name: 'Back' }).click();

  await expect(page.getByText('Tropical Coast', { exact: true })).toBeVisible();
  await expect(page.getByText('Hard', { exact: true })).toBeVisible();
});

test('race starts, accepts keyboard input, pauses, resumes, and restarts', async ({ page }) => {
  await page.getByRole('button', { name: 'PLAY NOW' }).click();
  await expect(page.getByRole('button', { name: 'Pause race' })).toBeVisible();
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('ArrowUp');
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');
  await page.keyboard.press('p');

  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'RESUME' }).click();
  await expect(page.getByRole('button', { name: 'Pause race' })).toBeVisible();

  await page.getByRole('button', { name: 'Pause race' }).click();
  await page.getByRole('button', { name: 'Restart Race' }).click();
  await expect(page.getByRole('button', { name: 'Pause race' })).toBeVisible();
});

test('touch controls appear and remain within a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'PLAY NOW' }).click();

  const controlNames = ['Steer left', 'Steer right', 'Nitro boost', 'Accelerate', 'Brake'];
  for (const name of controlNames) {
    await expect(page.getByRole('button', { name })).toBeVisible();
  }

  const outOfBounds = await page.locator('button').evaluateAll((buttons) =>
    buttons
      .filter((button) => {
        const style = getComputedStyle(button);
        return style.display !== 'none' && style.visibility !== 'hidden';
      })
      .map((button) => {
        const rect = button.getBoundingClientRect();
        return rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight;
      })
      .some(Boolean),
  );
  expect(outOfBounds).toBe(false);
});

test('saved high score is restored after reload', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('neon-rush-3d-save-v1', JSON.stringify({ bestScore: 12345 }));
  });
  await page.reload();

  await expect(page.getByText('12,345', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('12,345', { exact: true })).toBeVisible();
});
