import { expect, test } from '@playwright/test';
import path from 'node:path';

const SHOT_DIR =
  'C:/Users/dalea/.gemini/antigravity-cli/brain/b4ef0006-f96e-4578-9ac3-6d20c1cc0dea/scratch';

test('AXIS full focus, ascent map, kanban, audio, and light/dark flow', async ({ page }) => {
  const errors: string[] = [];
  const failedLocalRequests: string[] = [];

  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('youtube.com') && !text.includes('fonts.g')) {
        errors.push(`console.error: ${text}`);
      }
    }
  });
  page.on('response', (res) => {
    if (res.url().startsWith('http://127.0.0.1:4173') && res.status() >= 400) {
      failedLocalRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  await expect(page.getByRole('timer', { name: '25:00' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-lockin-light.png') });

  // Kanban add -> Lock In
  await page.getByRole('button', { name: /board/i }).click();
  await page.getByLabel('New task title').fill('Ship AXIS v1');
  await page.getByLabel('Optional task note or link').fill('Review Fuji trail alignment');
  await page.getByRole('button', { name: /^add$/i }).click();
  await page.getByLabel('New task title').fill('Record ambient rain loop');
  await page.getByRole('button', { name: /^add$/i }).click();
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-board-light.png') });

  await page.getByRole('button', { name: /^lock in$/i }).first().click();
  await expect(page.getByText('Ship AXIS v1')).toBeVisible();

  // Advance one Focus session -> auto-reveals Fuji Map at 5th Station Break
  await page.getByRole('button', { name: /complete and skip to next phase/i }).click();
  await expect(page.getByText('RESTING AT 5TH STATION')).toBeVisible();
  await page.waitForTimeout(700);

  const lightMapLoaded = await page.evaluate(async () => {
    const res = await fetch('/maps/fuji-light.png');
    return res.ok;
  });
  expect(lightMapLoaded).toBe(true);
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-map-light.png') });

  // Switch to Dark Mode and inspect both Map + Lock-In
  await page.getByRole('button', { name: /switch to dark theme/i }).click();
  const darkMapLoaded = await page.evaluate(async () => {
    const res = await fetch('/maps/fuji-dark.png');
    return res.ok;
  });
  expect(darkMapLoaded).toBe(true);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-map-dark.png') });

  // Switch to Dot-Matrix Card widget on Dark Map briefly
  await page.getByRole('button', { name: /switch music widget style/i }).click();
  await page.getByRole('button', { name: /lock-in/i }).click();
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-lockin-dark.png') });

  // Open Audio Drawer and verify Rain slider + YouTube RD stripping notice
  await page.getByRole('button', { name: /open audio mixer/i }).click();
  await page.getByLabel('YouTube URL').fill(
    'https://www.youtube.com/watch?v=hS41EWTXtkE&list=RDhS41EWTXtkE&start_radio=1&t=3522s',
  );
  await page.getByRole('button', { name: /^load$/i }).click();
  await expect(page.getByText(/auto-mix radio param stripped/i)).toBeVisible();
  await page.getByRole('button', { name: /close audio drawer/i }).click();

  // Mobile layout check (390x844 Light)
  await page.getByRole('button', { name: /switch to light theme/i }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-mobile-light.png') });

  expect(errors).toEqual([]);
  expect(failedLocalRequests).toEqual([]);
});
