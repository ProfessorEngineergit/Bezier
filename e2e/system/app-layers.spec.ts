/**
 * Escape in the app follows the design system's layer stack: the topmost thing closes, a tool goes
 * before a panel, a field keeps its own Escape, and a dialog belongs to the screen it was opened on.
 * A menu on top hides what is under it, and a second panel opens beside the first.
 */

import { addBox, canvasRect, openApp, openItems, railButton } from '../app.js';
import { expect, test } from '../fixtures.js';

test('Escape closes Section View when no tool is in use', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await railButton(page, 'Section View').click();
  const panel = page
    .getByRole('region', { name: 'Section View' })
    .or(page.locator('[aria-label="Section View"]'));
  await expect(panel.first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel.first()).toBeHidden();
});

test('in a sketch Escape goes to the sketch first; the panel waits', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await railButton(page, 'Section View').click();
  const panel = page.locator('[aria-label="Section View"]').first();
  await expect(panel).toBeVisible();
  await railButton(page, 'Sketch').click();
  const rect = await canvasRect(page);
  await page.mouse.click(rect.x + rect.width * 0.5, rect.y + rect.height * 0.75);
  await railButton(page, 'Rectangle').click();
  // Rectangle tool off, then the sketch left: the panel stays through both.
  await page.keyboard.press('Escape');
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeVisible();
  await expect(page.locator('.rail__labelName', { hasText: 'Finish Sketch' })).toHaveCount(0);
  // Nothing of the sketch left to take it: now the panel closes.
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('Escape in a field puts its value back and keeps the panel; the next one closes it', async ({
  page,
}) => {
  await openApp(page);
  await addBox(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await railButton(page, 'Section View').click();
  const panel = page.locator('[aria-label="Section View"]').first();
  const field = panel.getByRole('textbox').or(panel.getByRole('spinbutton')).first();
  const before = await field.inputValue();
  await field.click();
  await field.fill('3');
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue(before);
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('the report window closes with Escape wherever focus is, and stays with its screen', async ({
  page,
}) => {
  await openApp(page);
  const report = page.locator('.wiki-window[aria-label="Report a problem"]');
  await page.getByRole('button', { name: 'Report a problem' }).click();
  await expect(report.first()).toBeVisible();
  // Focus out of the window: Escape must still close it.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Escape');
  await expect(report.first()).toBeHidden();

  await page.getByRole('button', { name: 'Report a problem' }).click();
  await expect(report.first()).toBeVisible();
  await page.getByRole('button', { name: 'Projects' }).click();
  await expect(page.locator('.library[data-loaded]')).toBeVisible();
  await expect(report.first()).toBeHidden();
});

test('without blur a menu is opaque, so the rail under it does not show through its text', async ({
  page,
}) => {
  await openApp(page);
  await addBox(page);
  await openItems(page);
  // The automatic glass of a machine without acceleration, whatever this one has.
  await page.evaluate(() => document.documentElement.setAttribute('data-glass', 'tinted'));
  await page.locator('.history-step').first().click({ button: 'right' });
  const menu = page.getByRole('menu').first();
  await expect(menu).toBeVisible();
  const alpha = await menu.evaluate((element) => {
    const probe = document.createElement('canvas').getContext('2d');
    if (!probe) return -1;
    probe.fillStyle = getComputedStyle(element).backgroundColor;
    probe.fillRect(0, 0, 1, 1);
    return probe.getImageData(0, 0, 1, 1).data[3];
  });
  expect(alpha).toBe(255);
});

test('a second panel opens beside the first instead of on top of it, and the first stays', async ({
  page,
}) => {
  await openApp(page);
  await addBox(page);
  await page.keyboard.press('Escape');
  await railButton(page, 'Measure').click();
  const measure = page.locator('.inspection-panel[aria-label="Measurements"]');
  await expect(measure).toBeVisible();
  const before = await measure.boundingBox();
  let wall = railButton(page, 'Wall thickness');
  if (!(await wall.isVisible())) {
    await railButton(page, 'Tools').click();
    wall = railButton(page, 'Wall thickness');
  }
  await wall.click();
  const second = page.locator('.inspection-panel[aria-label="Wall thickness"]');
  await expect(second).toBeVisible();
  await expect
    .poll(async () => {
      const a = await measure.boundingBox();
      const b = await second.boundingBox();
      if (a === null || b === null) return 'missing';
      const apart =
        b.x + b.width <= a.x ||
        a.x + a.width <= b.x ||
        b.y + b.height <= a.y ||
        a.y + a.height <= b.y;
      return apart ? 'apart' : 'overlap';
    })
    .toBe('apart');
  expect(await measure.boundingBox()).toEqual(before);
});
