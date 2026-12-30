import { expect, test } from '@playwright/test';
import path from 'node:path';

const SHOT_DIR =
  'C:/Users/dalea/.gemini/antigravity-cli/brain/e086718d-9f2b-4262-8ede-40a95dc3f7a8/scratch';

test('Kanban card subtasks create, auto-move, persist, and sync with Lock-In view', async ({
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

  await page.getByRole('button', { name: /board/i }).click();
  await page.getByRole('button', { name: /^add$/i }).click();

  await page.getByLabel('New task title').fill('Tingi');
  const stepInput = page.getByRole('textbox', { name: 'Add checklist step', exact: true });
  await stepInput.fill('Do the receipt scanner');
  await stepInput.press('Enter');
  await stepInput.fill('Do the debt tab');
  await page.getByRole('button', { name: /add checklist step button/i }).click();
  await page.getByRole('button', { name: /^add task$/i }).click();

  const todoCol = page.getByRole('region', { name: /^TO DO$/i });
  const doingCol = page.getByRole('region', { name: /^IN PROGRESS$/i });
  const doneCol = page.getByRole('region', { name: /^DONE$/i });

  await expect(todoCol).toContainText('Tingi');
  await expect(todoCol).toContainText('0/2');

  await page.getByRole('checkbox', { name: /do the receipt scanner/i }).click();
  await expect(doingCol).toContainText('Tingi');
  await expect(doingCol).toContainText('1/2');

  // Wait briefly for the 150ms debounced localStorage save before reloading
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /board/i }).click();

  await expect(doingCol).toContainText('Tingi');
  await expect(page.getByRole('checkbox', { name: /do the receipt scanner/i })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /do the debt tab/i })).not.toBeChecked();

  await page.getByRole('button', { name: /add step to tingi/i }).click();
  const inlineInput = page.getByLabel('New step for Tingi');
  await inlineInput.fill('Polish UI');
  await inlineInput.press('Enter');
  await page.getByRole('button', { name: /cancel adding step/i }).click();
  await expect(doingCol).toContainText('1/3');

  await page.screenshot({ path: path.join(SHOT_DIR, 'board-subtasks-desktop.png') });

  await page.getByRole('button', { name: /^lock in$/i }).click();
  const checklistToggle = page.getByRole('button', { name: /toggle active task checklist/i });
  await expect(checklistToggle).toContainText('1/3');
  await checklistToggle.click();
  await page.screenshot({ path: path.join(SHOT_DIR, 'lockin-subtasks-desktop.png') });

  await page.getByRole('checkbox', { name: /do the debt tab/i }).check();
  await page.getByRole('checkbox', { name: /polish ui/i }).click();
  await expect(checklistToggle).toHaveCount(0);
  await expect(page.getByLabel('Current intention')).toBeVisible();

  await page.getByRole('button', { name: /board/i }).click();
  await expect(doneCol).toContainText('Tingi');
  await expect(doneCol).toContainText('3/3');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasHorizontalOverflow).toBe(false);
  await page.screenshot({ path: path.join(SHOT_DIR, 'board-subtasks-mobile.png') });

  expect(errors).toEqual([]);
  expect(failedLocalRequests).toEqual([]);
});
