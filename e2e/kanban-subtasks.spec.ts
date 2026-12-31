import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR =
  'C:/Users/dalea/.gemini/antigravity-cli/brain/cc785219-9ab3-4fe8-bfac-9b3a3306b632/scratch';
fs.mkdirSync(SHOT_DIR, { recursive: true });

test('Standalone Kanban cards use split arrows, auto-move subtasks, archive to drawer, expand, restore, and confirm deletes', async ({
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
  await expect(page.getByRole('button', { name: /^lock in$/i })).toHaveCount(0);
  await expect(page.getByText('0P', { exact: true })).toHaveCount(0);

  // TO DO card keeps right arrow on the right edge
  const todoCardBox = await todoCol.locator('article').first().boundingBox();
  const todoRightArrowBox = await page.getByRole('button', { name: /move tingi right/i }).boundingBox();
  expect(todoCardBox).not.toBeNull();
  expect(todoRightArrowBox).not.toBeNull();
  expect(todoRightArrowBox!.x).toBeGreaterThan(todoCardBox!.x + todoCardBox!.width / 2);

  await page.getByRole('checkbox', { name: /do the receipt scanner/i }).click();
  await expect(doingCol).toContainText('Tingi');
  await expect(doingCol).toContainText('1/2');

  // IN PROGRESS card splits left and right arrows
  const doingLeftBox = await page.getByRole('button', { name: /move tingi left/i }).boundingBox();
  const doingRightBox = await page.getByRole('button', { name: /move tingi right/i }).boundingBox();
  expect(doingLeftBox).not.toBeNull();
  expect(doingRightBox).not.toBeNull();
  expect(doingRightBox!.x).toBeGreaterThan(doingLeftBox!.x + 120);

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

  // Complete remaining steps -> auto-moves to DONE
  await page.getByRole('checkbox', { name: /do the debt tab/i }).check();
  await page.getByRole('checkbox', { name: /polish ui/i }).click();
  await expect(doneCol).toContainText('Tingi');
  await expect(doneCol).toContainText('3/3');

  // Add a second flat task and move it to DONE with split arrows
  await page.getByRole('button', { name: /^add$/i }).click();
  await page.getByLabel('New task title').fill('Portfolio cleanup');
  await page.getByLabel('Optional task note').fill('Check live links');
  await page.getByRole('button', { name: /^add task$/i }).click();
  await page.getByRole('button', { name: /move portfolio cleanup right/i }).click();
  await page.getByRole('button', { name: /move portfolio cleanup right/i }).click();
  await expect(doneCol).toContainText('Portfolio cleanup');

  const doneLeftBox = await page.getByRole('button', { name: /move tingi left/i }).boundingBox();
  const doneArchiveBox = await page.getByRole('button', { name: /archive tingi/i }).boundingBox();
  expect(doneLeftBox).not.toBeNull();
  expect(doneArchiveBox).not.toBeNull();
  expect(doneArchiveBox!.x).toBeGreaterThan(doneLeftBox!.x + 120);

  await page.screenshot({ path: path.join(SHOT_DIR, 'board-standalone-desktop.png') });

  // Archive Tingi individually, then sweep remaining DONE card via ARCHIVE ALL
  await page.getByRole('button', { name: /archive tingi/i }).click();
  await expect(doneCol).not.toContainText('Tingi');
  await expect(page.getByRole('button', { name: /open archive \(1\)/i })).toBeVisible();

  await page.getByRole('button', { name: /archive all done tasks/i }).click();
  await expect(doneCol).not.toContainText('Portfolio cleanup');
  await expect(page.getByRole('button', { name: /open archive \(2\)/i })).toBeVisible();

  // Reload to verify archived state persists
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /board/i }).click();

  await page.getByRole('button', { name: /open archive \(2\)/i }).click();
  const archiveDrawer = page.getByRole('dialog', { name: /archived tasks/i });
  await expect(archiveDrawer).toBeVisible();
  const tingiSummary = archiveDrawer.getByRole('button', { name: /^tingi\b/i });
  await expect(tingiSummary).toHaveAttribute('aria-expanded', 'false');
  await expect(archiveDrawer).not.toContainText('Do the receipt scanner');

  await tingiSummary.click();
  await expect(tingiSummary).toHaveAttribute('aria-expanded', 'true');
  await expect(archiveDrawer).toContainText('Do the receipt scanner');
  await expect(archiveDrawer).toContainText('Polish UI');
  await page.screenshot({ path: path.join(SHOT_DIR, 'archive-drawer-desktop.png') });

  // Delete confirmation Escape closes only ConfirmDialog, not ArchiveDrawer
  await archiveDrawer.getByRole('button', { name: /delete archived task tingi/i }).click();
  await expect(page.getByRole('alertdialog', { name: /delete task/i })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog', { name: /delete task/i })).toHaveCount(0);
  await expect(archiveDrawer).toBeVisible();

  // Restore Tingi back to DONE
  await archiveDrawer.getByRole('button', { name: /restore tingi/i }).click();
  await expect(doneCol).toContainText('Tingi');
  await page.getByRole('button', { name: /close archive drawer/i }).click();
  await expect(page.getByRole('button', { name: /open archive \(1\)/i })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(hasHorizontalOverflow).toBe(false);
  await page.screenshot({ path: path.join(SHOT_DIR, 'board-archive-mobile.png') });

  expect(errors).toEqual([]);
  expect(failedLocalRequests).toEqual([]);
});

test('Kanban renders 8+ checkboxes without clipping and supports inline and modal editing', async ({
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

  await page.getByLabel('New task title').fill('OJT Application');
  await page.getByLabel('Optional task note').fill('Apply to ojt with MOA');
  const stepInput = page.getByRole('textbox', { name: 'Add checklist step', exact: true });
  for (let i = 1; i <= 8; i += 1) {
    await stepInput.fill(`Company ${i}`);
    await stepInput.press('Enter');
  }
  await page.getByRole('button', { name: /^add task$/i }).click();

  const todoCol = page.getByRole('region', { name: /^TO DO$/i });
  const doingCol = page.getByRole('region', { name: /^IN PROGRESS$/i });
  await expect(todoCol).toContainText('0/8');

  const cardListMetrics = await page
    .getByRole('checkbox', { name: /company 1/i })
    .evaluate((el) => {
      const ul = el.closest('ul');
      if (!ul) return null;
      return { scrollHeight: ul.scrollHeight, clientHeight: ul.clientHeight };
    });
  expect(cardListMetrics).not.toBeNull();
  expect(cardListMetrics!.scrollHeight).toBeLessThanOrEqual(cardListMetrics!.clientHeight + 1);

  await page.getByRole('checkbox', { name: /company 1/i }).click();
  await expect(doingCol).toContainText('1/8');

  const company2Row = doingCol.locator('li', { hasText: 'Company 2' });
  const company2Actions = company2Row.locator('.hover-reveal-actions');
  await expect(company2Actions).toHaveCSS('opacity', '0');
  await company2Row.hover();
  await expect(company2Actions).toHaveCSS('opacity', '1');
  await page.screenshot({ path: path.join(SHOT_DIR, 'board-hover-row-desktop.png') });

  await page.getByRole('button', { name: /edit step company 2/i }).click();
  const inlineEdit = page.getByLabel('Edit step input for Company 2');
  await inlineEdit.fill('Elinnov Technologies, Inc.');
  await inlineEdit.press('Enter');
  await expect(doingCol).toContainText('Elinnov Technologies, Inc.');

  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /board/i }).click();
  await expect(doingCol).toContainText('Elinnov Technologies, Inc.');
  await expect(page.getByRole('checkbox', { name: /company 1/i })).toBeChecked();

  await page.getByRole('button', { name: /edit ojt application/i }).click();
  await expect(page.getByRole('dialog', { name: /edit task/i })).toBeVisible();
  await page.getByLabel('Edit task title').fill('OJT Applications');
  await page.getByLabel('Edit task note').fill('Apply with MOA and resume');
  const modalItem3Row = page.getByRole('dialog', { name: /edit task/i }).locator('li').nth(2);
  await modalItem3Row.hover();
  await page.getByRole('button', { name: /edit draft step company 3/i }).click();
  const modalItem3Input = page.getByLabel('Checklist item 3');
  await expect(modalItem3Input).toBeFocused();
  await modalItem3Input.fill('Ally Techno Grit Solutions');
  await page.screenshot({ path: path.join(SHOT_DIR, 'board-edit-modal-desktop.png') });
  await page.getByRole('textbox', { name: 'Add checklist step', exact: true }).fill('Company 9');
  await page.getByRole('textbox', { name: 'Add checklist step', exact: true }).press('Enter');

  await page.getByRole('button', { name: /^save changes$/i }).click();
  await expect(doingCol).toContainText('OJT Applications');
  await expect(doingCol).toContainText('Apply with MOA and resume');
  await expect(doingCol).toContainText('1/9');
  await expect(doingCol).toContainText('Ally Techno Grit Solutions');
  await expect(doingCol).toContainText('Company 9');

  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: /board/i }).click();

  await expect(doingCol).toContainText('OJT Applications');
  await expect(doingCol).toContainText('1/9');
  await expect(page.getByRole('checkbox', { name: /company 1/i })).toBeChecked();
  await expect(doingCol).toContainText('Ally Techno Grit Solutions');
  await expect(doingCol).toContainText('Company 9');
  await page.screenshot({ path: path.join(SHOT_DIR, 'board-edit-unlimited-desktop.png') });

  const company9Row = doingCol.locator('li', { hasText: 'Company 9' });
  await company9Row.hover();
  await page.getByRole('button', { name: /remove step company 9/i }).click();
  const deleteStepDialog = page.getByRole('alertdialog', { name: /delete step/i });
  await expect(deleteStepDialog).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, 'confirm-delete-step-desktop.png') });
  await page.getByRole('button', { name: /^cancel$/i }).click();
  await expect(doingCol).toContainText('1/9');

  await company9Row.hover();
  await page.getByRole('button', { name: /remove step company 9/i }).click();
  await page.getByRole('button', { name: /^delete$/i }).click();
  await expect(doingCol).toContainText('1/8');

  await page.getByRole('button', { name: /delete ojt applications/i }).click();
  const deleteCardDialog = page.getByRole('alertdialog', { name: /delete task/i });
  await expect(deleteCardDialog).toContainText('OJT Applications');
  await expect(deleteCardDialog).toContainText('8 checklist steps');
  await page.screenshot({ path: path.join(SHOT_DIR, 'confirm-delete-card-desktop.png') });
  await page.keyboard.press('Escape');
  await expect(doingCol).toContainText('OJT Applications');

  await page.getByRole('button', { name: /delete ojt applications/i }).click();
  await page.getByRole('button', { name: /^delete$/i }).click();
  await expect(doingCol).not.toContainText('OJT Applications');

  expect(errors).toEqual([]);
  expect(failedLocalRequests).toEqual([]);
});
