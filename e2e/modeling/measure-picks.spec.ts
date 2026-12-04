/**
 * Measure reads what is clicked: a face gives its area, an edge its length, and round geometry its
 * radius. The starter box is 40 × 20 × 15; its edge at x 40, z 15 is rounded by 2 mm first.
 */

import type { Page } from '@playwright/test';
import { addBox, canvasRect, openApp, railButton, screenPointOf } from '../app.js';
import { expect, test } from '../fixtures.js';

const ROUND = Math.SQRT1_2 * 2;

async function roundedBox(page: Page) {
  await openApp(page);
  await addBox(page);
  const at = screenPointOf(await canvasRect(page), { x: 40, y: 10, z: 15 });
  await page.mouse.click(at.x, at.y);
  await page.locator('.edge-gizmo__value').click();
  await page.locator('.edge-gizmo__value--input').fill('2');
  await page.locator('.edge-gizmo__value--input').press('Enter');
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await railButton(page, 'Measure').click();
  const panel = page.getByRole('complementary', { name: 'Measurements' });
  // Move the floating panel off the part before clicking it.
  const grip = panel.getByRole('button', { name: 'Move Measure panel' });
  await grip.focus();
  for (let i = 0; i < 22; i++) await grip.press('Shift+ArrowLeft');
  return panel;
}

async function click(page: Page, point: { x: number; y: number; z: number }) {
  const at = screenPointOf(await canvasRect(page), point);
  await page.mouse.click(at.x, at.y);
}

test('a click on a face, a straight edge and a fillet reads each one', async ({ page }) => {
  const panel = await roundedBox(page);
  const picked = panel.getByRole('region', { name: 'Picked measurements' });
  const rows = picked.locator('.measure-facts > div');

  await click(page, { x: 15, y: 10, z: 15 });
  await expect(picked.locator('.inspection-panel__eyebrow')).toHaveText('Flat face');
  // The top lost a 2 mm strip to the round.
  await expect(rows).toHaveText(['Area760 mm²']);

  await click(page, { x: 15, y: 0, z: 15 });
  await expect(picked.locator('.inspection-panel__eyebrow')).toHaveText('Straight edge');
  await expect(rows).toHaveText(['Length38 mm']);

  // The round's end: a quarter circle on the front face.
  await click(page, { x: 38 + ROUND, y: 0, z: 13 + ROUND });
  await expect(picked.locator('.inspection-panel__eyebrow')).toHaveText('Arc');
  await expect(rows).toHaveText(['Length3.1416 mm', 'Radius2 mm', 'Diameter4 mm']);

  // The point measurement goes on as before; a new measurement clears the clicked one too.
  await expect(panel.locator('.measure-result dd')).toHaveText(/mm$/);
  await panel.getByRole('button', { name: 'New measurement' }).click();
  await expect(picked).toHaveCount(0);
});

test('the fillet itself gives its radius', async ({ page }) => {
  const panel = await roundedBox(page);
  const picked = panel.getByRole('region', { name: 'Picked measurements' });
  // Halfway along the round, away from its border edges.
  await click(page, { x: 38 + ROUND, y: 10, z: 13 + ROUND });
  await expect(picked.locator('.measure-facts > div')).toHaveText([
    'Area62.8319 mm²',
    'Radius2 mm',
    'Diameter4 mm',
  ]);
});
