/**
 * How the design system's floating parts behave, on the gallery (`/?system`): the menu by keyboard
 * and pointer, the submenu's safe triangle, Escape closing only the topmost layer, flipping at the
 * window's edge, tooltips, a right-click menu from the actions registry, the dropdown and the
 * command search.
 */

import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures.js';

const said = (page: Page) => page.locator('#gallery-said');
const overlays = (page: Page) =>
  page.getByRole('region', { name: 'Overlays' }).or(page.locator('[aria-label="Overlays"]'));

async function open(page: Page) {
  await page.goto('/?system');
  await expect(overlays(page)).toBeVisible();
}

async function openMore(page: Page) {
  await overlays(page).getByRole('button', { name: 'More' }).click();
  const menu = page.getByRole('menu', { name: 'More' });
  await expect(menu).toBeVisible();
  return menu;
}

test('a menu is worked by keyboard: arrows, a letter, Enter', async ({ page }) => {
  await open(page);
  const menu = await openMore(page);
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', { name: /Rename/ })).toBeFocused();
  await page.keyboard.press('d');
  await expect(menu.getByRole('menuitem', { name: /Duplicate/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(menu).toBeHidden();
  await expect(said(page)).toHaveText('Ran duplicate');
});

test('a menu grows under its trigger and puts focus back on it when it closes', async ({
  page,
}) => {
  await open(page);
  const trigger = overlays(page).getByRole('button', { name: 'More' });
  const menu = await openMore(page);
  const t = await trigger.boundingBox();
  const m = await menu.boundingBox();
  if (t === null || m === null) throw new Error('no boxes');
  expect(m.y).toBeGreaterThanOrEqual(t.y + t.height);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('a grey item says why in its tooltip, and the red delete comes last', async ({ page }) => {
  await open(page);
  const menu = await openMore(page);
  const hide = menu.getByRole('menuitem', { name: 'Hide' });
  await expect(hide).toHaveAttribute('aria-disabled', 'true');
  await hide.hover();
  await expect(page.getByRole('tooltip')).toHaveText('It is the only body shown.');
  const items = menu
    .getByRole('menuitem')
    .or(menu.getByRole('menuitemcheckbox'))
    .or(menu.getByRole('menuitemradio'));
  await expect(items.last()).toHaveText('Delete');
  await expect(items.last()).toHaveAttribute('data-danger', '');
});

test('a submenu stays open while the pointer crosses another item on its way there', async ({
  page,
}) => {
  await open(page);
  const menu = await openMore(page);
  const parent = menu.getByRole('menuitem', { name: 'Move to folder' });
  await parent.hover();
  const submenu = page.getByRole('menu', { name: 'Move to folder' });
  await expect(submenu).toBeVisible();
  const p = await parent.boundingBox();
  const s = await submenu.boundingBox();
  if (p === null || s === null) throw new Error('no boxes');
  // From the parent item, a diagonal down toward the submenu's lower part, crossing "Isolate".
  const from = { x: p.x + p.width - 30, y: p.y + p.height / 2 };
  const to = { x: s.x + 4, y: s.y + s.height - 6 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await expect(submenu).toBeVisible();
  await submenu.getByRole('menuitem', { name: 'Fasteners' }).click();
  await expect(said(page)).toHaveText('Ran fasteners');
});

test('a submenu closes when the pointer settles on another item', async ({ page }) => {
  await open(page);
  const menu = await openMore(page);
  await menu.getByRole('menuitem', { name: 'Move to folder' }).hover();
  const submenu = page.getByRole('menu', { name: 'Move to folder' });
  await expect(submenu).toBeVisible();
  const rename = await menu.getByRole('menuitem', { name: /Rename/ }).boundingBox();
  if (rename === null) throw new Error('no box');
  // Straight up, away from the submenu: two moves outside the triangle hand over.
  await page.mouse.move(rename.x + 20, rename.y + rename.height / 2, { steps: 4 });
  await page.mouse.move(rename.x + 24, rename.y + rename.height / 2);
  await expect(submenu).toBeHidden();
});

test('Escape closes the menu over a dialog first, then the dialog', async ({ page }) => {
  await open(page);
  const opener = overlays(page).getByRole('button', { name: 'Open dialog' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'Sheet' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: /Size/ }).click();
  const menu = page.getByRole('menu', { name: 'Size' });
  await expect(menu).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a menu at the window corner opens up and to the left, inside the margin', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Edge menu' }).click();
  const menu = page.getByRole('menu', { name: 'Edge' });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('data-up');
  const box = await menu.boundingBox();
  const view = page.viewportSize();
  if (box === null || view === null) throw new Error('no box');
  expect(box.x + box.width).toBeLessThanOrEqual(view.width - 8 + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height - 8 + 0.5);
});

test('a right-click on a row opens its actions from the registry, at the pointer', async ({
  page,
}) => {
  await open(page);
  const row = overlays(page).getByRole('option', { name: 'Lid' });
  const r = await row.boundingBox();
  if (r === null) throw new Error('no box');
  await page.mouse.click(r.x + 40, r.y + r.height / 2, { button: 'right' });
  const menu = page.getByRole('menu', { name: 'Lid' });
  await expect(menu).toBeVisible();
  const m = await menu.boundingBox();
  expect(Math.abs((m?.x ?? 0) - (r.x + 40))).toBeLessThan(2);
  await expect(menu.getByRole('menuitem')).toHaveText(['Duplicate⌘D', 'Export…', 'Delete']);
  await menu.getByRole('menuitem', { name: 'Export…' }).click();
  await expect(said(page)).toHaveText('Ran export Lid');
});

test('an icon button shows its name in a tooltip; the next one shows at once', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'New folder' }).hover();
  await expect(page.getByRole('tooltip')).toHaveText('New folder');
  await page
    .getByRole('region', { name: 'Items' })
    .or(page.locator('[aria-label="Items"]'))
    .getByRole('button', { name: 'More' })
    .hover();
  await expect(page.getByRole('tooltip')).toHaveText('More', { timeout: 300 });
});

test('a dropdown ticks the current value and changes it', async ({ page }) => {
  await open(page);
  const dropdown = overlays(page).getByRole('button', { name: /Units/ });
  await expect(dropdown).toHaveAccessibleName('Units: Millimetres');
  await dropdown.click();
  const menu = page.getByRole('menu', { name: 'Units' });
  await expect(menu.getByRole('menuitemradio', { name: 'Millimetres' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await menu.getByRole('menuitemradio', { name: 'Inches' }).click();
  await expect(dropdown).toHaveAccessibleName('Units: Inches');
});

test('the command search finds by any words, with what is selected first', async ({ page }) => {
  await open(page);
  await overlays(page).getByRole('button', { name: 'Search ⌘K' }).click();
  const search = page.getByRole('dialog', { name: 'Search commands' });
  await expect(search).toBeVisible();
  await expect(search.getByRole('option').first()).toHaveText(/Duplicate · Lid/);
  await page.keyboard.type('stl exp');
  await expect(search.getByRole('option')).toHaveText(['Export as STL']);
  await page.keyboard.press('Enter');
  await expect(search).toBeHidden();
  await expect(said(page)).toHaveText('Ran export-stl');
});
