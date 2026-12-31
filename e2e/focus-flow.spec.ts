import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR =
  'C:/Users/dalea/.gemini/antigravity-cli/brain/cc785219-9ab3-4fe8-bfac-9b3a3306b632/scratch';
fs.mkdirSync(SHOT_DIR, { recursive: true });

test('AXIS full focus, ascent map, standalone kanban, audio, and light/dark flow', async ({
  page,
}) => {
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
  const intentionInput = page.getByLabel('Current intention');
  await expect(intentionInput).toHaveAttribute('placeholder', 'What are you locking in on?');
  await intentionInput.fill('Ship AXIS v1.3');
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-lockin-light.png') });

  // Standalone Kanban add & move with split arrows
  await page.getByRole('button', { name: /board/i }).click();
  await page.getByRole('button', { name: /^add$/i }).click();
  await page.getByLabel('New task title').fill('Ship AXIS v1');
  await page.getByLabel('Optional task note').fill('Review Fuji trail alignment');
  await page.getByRole('button', { name: /^add task$/i }).click();

  await page.getByRole('button', { name: /^add$/i }).click();
  await page.getByLabel('New task title').fill('Record ambient rain loop');
  await page.getByRole('button', { name: /^add task$/i }).click();

  await expect(page.getByRole('button', { name: /^lock in$/i })).toHaveCount(0);
  await page.getByRole('button', { name: /move ship axis v1 right/i }).click();
  await expect(page.getByRole('region', { name: /^IN PROGRESS$/i })).toContainText('Ship AXIS v1');

  // Return to standalone Lock-In -> advance Focus session -> auto-reveals Fuji Map at 5th Station
  await page.getByRole('button', { name: /lock-in/i }).click();
  await expect(page.getByLabel('Current intention')).toHaveValue('Ship AXIS v1.3');
  await page.getByRole('button', { name: /complete and skip to next phase/i }).click();
  await expect(page.getByText('RESTING AT 5TH STATION')).toBeVisible();
  await page.waitForTimeout(700);

  const lightMapLoaded = await page.evaluate(async () => {
    const res = await fetch('/maps/fuji-light.png');
    return res.ok;
  });
  expect(lightMapLoaded).toBe(true);
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-map-light.png') });

  // Switch to Dark Mode via General Settings
  await page.getByRole('button', { name: /open settings/i }).click();
  await page.getByRole('button', { name: /^dark$/i }).click();
  await page.getByRole('button', { name: /^done$/i }).click();

  const darkMapLoaded = await page.evaluate(async () => {
    const res = await fetch('/maps/fuji-dark.png');
    return res.ok;
  });
  expect(darkMapLoaded).toBe(true);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-map-dark.png') });

  // Return to Lock-In on dark theme
  await page.getByRole('button', { name: /lock-in/i }).click();
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-lockin-dark.png') });

  // Open Audio Drawer and verify YouTube RD stripping notice
  await page.getByRole('button', { name: /open audio mixer/i }).click();
  await page.getByLabel('YouTube URL').fill(
    'https://www.youtube.com/watch?v=hS41EWTXtkE&list=RDhS41EWTXtkE&start_radio=1&t=3522s',
  );
  await page.getByRole('button', { name: /^load$/i }).click();
  await expect(page.getByText(/auto-mix radio param stripped/i)).toBeVisible();
  await page.getByRole('button', { name: /close audio drawer/i }).click();

  // Mobile layout check (390x844 Light)
  await page.getByRole('button', { name: /open settings/i }).click();
  await page.getByRole('button', { name: /^light$/i }).click();
  await page.getByRole('button', { name: /^done$/i }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(SHOT_DIR, 'axis-mobile-light.png') });

  expect(errors).toEqual([]);
  expect(failedLocalRequests).toEqual([]);
});
