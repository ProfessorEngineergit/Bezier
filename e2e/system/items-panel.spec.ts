/**
 * The Items panel on the design system, as people use it (history and references off, as by
 * default): on the grid, typing finds rather than firing shortcuts, a row's right-click holds its
 * actions, bodies go into folders from the menu or by dragging, and the filter says what it shows.
 */

import type { Page } from '@playwright/test';
import { addBox, openApp, openItems } from '../app.js';
import { expect, test } from '../fixtures.js';
import { measurePanels } from './measure.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const key = 'bezier.preferences';
    const stored = JSON.parse(window.localStorage.getItem(key) ?? '{}') as {
      values?: Record<string, unknown>;
    } & Record<string, unknown>;
    const values = stored.values ?? stored;
    values.showHistory = false;
    values.showReferences = false;
    window.localStorage.setItem(key, JSON.stringify(stored.values ? stored : values));
  });
});

/** Three bodies: the box, then two pasted copies. */
async function threeBodies(page: Page) {
  await openApp(page);
  await addBox(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await openItems(page);
  const body = page.locator('.tree-row[data-kind="body"]').first();
  await body.click();
  await page.keyboard.press('ControlOrMeta+c');
  // One paste at a time: a paste while the model is still rebuilding is refused (audit S14).
  for (const count of [2, 3]) {
    await page.keyboard.press('ControlOrMeta+v');
    await expect(page.locator('.tree-row[data-kind="body"]')).toHaveCount(count);
    await expect(page.locator('html[data-busy]')).toHaveCount(0);
  }
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
}

const panel = (page: Page) => page.locator('.items-panel');

test('the Items panel sits on the grid', async ({ page }) => {
  await threeBodies(page);
  const reports = await measurePanels(page, '.items-panel');
  expect(reports.flatMap((r) => r.problems)).toEqual([]);
});

test('the search finds a row; "/" goes there from the list, other keys stay the app’s', async ({
  page,
}) => {
  await threeBodies(page);
  await panel(page).locator('.tree-row[data-kind="body"]').first().click();
  await page.keyboard.press('/');
  const search = panel(page).getByRole('searchbox', { name: 'Find an item' });
  await expect(search).toBeFocused();
  await page.keyboard.type('sketch');
  await expect(panel(page).locator('.tree-row[data-kind="body"]')).toHaveCount(0);
  await expect(panel(page).locator('.tree-row[data-kind="sketch"]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(search).toHaveValue('');
  await expect(panel(page).locator('.tree-row[data-kind="body"]')).toHaveCount(3);
  // A body picked in the list keeps the app's keys: a letter is not taken for searching.
  await panel(page).locator('.tree-row[data-kind="body"]').first().click();
  await page.keyboard.press('m');
  await expect(search).not.toBeFocused();
  await expect(search).toHaveValue('');
});

test('a right-click on a body holds its actions, delete last', async ({ page }) => {
  await threeBodies(page);
  await panel(page).locator('.tree-row[data-kind="body"]').first().click({ button: 'right' });
  const menu = page.getByRole('menu', { name: 'Item' });
  await expect(menu).toBeVisible();
  const items = menu.getByRole('menuitem');
  await expect(items.first()).toHaveText(/Rename/);
  await expect(menu.getByRole('menuitem', { name: /Hide/ })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: /Move to folder/ })).toBeVisible();
  await expect(items.last()).toHaveText(/Delete/);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('Duplicate in a body’s menu copies that body, not the selection (audit F5)', async ({
  page,
}) => {
  await threeBodies(page);
  const rows = panel(page).locator('.tree-row[data-kind="body"]');
  await rows.first().click();
  await rows.last().click({ button: 'right' });
  await page
    .getByRole('menu', { name: 'Item' })
    .getByRole('menuitem', { name: /Duplicate/ })
    .click();
  await expect(rows).toHaveCount(4);
  // The copy is what is picked afterwards, so it is seen at once.
  await expect(rows.last()).toHaveAttribute('aria-selected', 'true');
});

test('Move to folder, New folder: the body goes into a folder that is named on the spot', async ({
  page,
}) => {
  await threeBodies(page);
  await panel(page).locator('.tree-row[data-kind="body"]').first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Move to folder/ }).hover();
  await page
    .getByRole('menu', { name: 'Move to folder' })
    .getByRole('menuitem', { name: 'New folder' })
    .click();
  // Typed at once: the name field is there before the folder is made, so nothing goes astray.
  await page.keyboard.type('Fasteners');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('searchbox', { name: 'Find an item' })).toHaveValue('');
  await expect(panel(page).locator('.tree-row[data-kind="folder"]')).toHaveText(/Fasteners/);
});

test('a body dragged onto a folder is filed there', async ({ page }) => {
  await threeBodies(page);
  // A folder first, from the menu.
  await panel(page).locator('.tree-row[data-kind="body"]').first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: /Move to folder/ }).hover();
  await page
    .getByRole('menu', { name: 'Move to folder' })
    .getByRole('menuitem', { name: 'New folder' })
    .click();
  await page.keyboard.press('Enter');
  const folder = panel(page).locator('.tree-row[data-kind="folder"]');
  await expect(folder).toHaveCount(1);
  const loose = panel(page).locator('.tree-row[data-kind="body"]').last();
  // By hand, in steps, as a person drags: press, travel, let go over the folder.
  const from = await loose.boundingBox();
  const to = await folder.boundingBox();
  if (from === null || to === null) throw new Error('no boxes');
  await page.mouse.move(from.x + 60, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 64, from.y + from.height / 2 - 6, { steps: 3 });
  await page.mouse.move(to.x + 60, to.y + to.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  // Both bodies are inside now: the folder holds two, one body is left outside it.
  await expect(panel(page).locator('.tree-row[data-kind="body"][style*="--depth: 1"]')).toHaveCount(
    2,
  );
});

test('the filter says what it shows and narrows the list', async ({ page }) => {
  await threeBodies(page);
  const filter = panel(page).getByRole('button', { name: /^Show:/ });
  await expect(filter).toHaveAccessibleName('Show: All items');
  await filter.click();
  await page.getByRole('menuitemradio', { name: 'Sketches' }).click();
  await expect(filter).toHaveAccessibleName('Show: Sketches');
  await expect(panel(page).locator('.tree-row[data-kind="body"]')).toHaveCount(0);
  await expect(panel(page).getByRole('searchbox')).toHaveAttribute('placeholder', 'Find a sketch');
});
