/** Export: the offered formats, a 3MF that is a valid zip, and exporting only the picked body. */

import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { addBox, openApp, openItems, selectionCount } from '../app.js';
import { expect, test } from '../fixtures.js';

async function exportAs(page: Page, label: string): Promise<Buffer> {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: new RegExp(`^${label}`) }).click();
  const file = await (await download).path();
  return readFileSync(file);
}

const stlTriangles = (bytes: Buffer) => bytes.readUInt32LE(80);

test('3MF comes out as a zip holding the model', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  const bytes = await exportAs(page, '3MF');
  expect(bytes.subarray(0, 2).toString()).toBe('PK');
  expect(bytes.toString('latin1')).toContain('unit="millimeter"');
});

test('only the picked body is exported when asked', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await openItems(page);
  await page.locator('.body-row', { hasText: /^Body 1$/ }).click();
  await page.keyboard.press('ControlOrMeta+d');
  await expect(page.locator('.body-row')).toHaveCount(2);

  // Escape steps back one level at a time: first the Tools flyout, then the selection. With nothing
  // picked, everything is exported.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(() => selectionCount(page)).toBe(0);
  const all = await exportAs(page, 'STL');
  // With a body picked, Export's first line names it: that is what goes out.
  await page.locator('.body-row', { hasText: 'Body 1 copy' }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(page.getByRole('menuitem', { name: /^Body 1 copy/ })).toBeVisible();
  await page.keyboard.press('Escape');
  const one = await exportAs(page, 'STL');
  expect(stlTriangles(one) * 2).toBe(stlTriangles(all));
});

test('one body is exported without selecting it first', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await openItems(page);
  await page.locator('.body-row', { hasText: /^Body 1$/ }).click();
  await page.keyboard.press('ControlOrMeta+d');
  await expect(page.locator('.body-row')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(() => selectionCount(page)).toBe(0);
  const all = await exportAs(page, 'STL');

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const scope = page.getByRole('menuitem', { name: /^All 2 bodies/ });
  await scope.hover();
  const bodies = page.getByRole('menu', { name: /All 2 bodies/ });
  await bodies.getByRole('menuitemcheckbox', { name: 'Body 1 copy' }).click();
  // The list stays open to tick more, and the menu's first line says what goes out.
  await expect(page.getByRole('menuitemcheckbox', { name: 'Body 1 copy' })).toBeChecked();
  await expect(page.getByRole('menuitem', { name: /^Body 1 copy/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: /^STL/ }).click();
  const one = readFileSync(await (await download).path());
  expect(stlTriangles(one) * 2).toBe(stlTriangles(all));
});

test('the mesh fineness for STL and 3MF shows which is chosen, and the menu stays', async ({
  page,
}) => {
  await openApp(page);
  await addBox(page);
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const menu = page.getByRole('menu', { name: 'Export' });
  await expect(menu).toContainText('Mesh for STL and 3MF');
  const fine = menu.getByRole('menuitemradio', { name: /^Fine/ });
  const coarse = menu.getByRole('menuitemradio', { name: /^Coarse/ });
  await fine.click();
  await expect(fine).toHaveAttribute('aria-checked', 'true');
  await expect(coarse).toHaveAttribute('aria-checked', 'false');
  await expect(menu).toBeVisible();
});
