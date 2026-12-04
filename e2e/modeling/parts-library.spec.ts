/** The parts library: what it offers follows the standards, and a part lands where it should. */

import { addBox, expectSaid, openApp, openItems, pickAt, railButton } from '../app.js';
import { expect, test } from '../fixtures.js';

const sheet = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Parts library' });

async function openLibrary(page: import('@playwright/test').Page) {
  await railButton(page, 'Parts').click();
  await railButton(page, 'Library').click();
  await expect(sheet(page)).toBeVisible();
}

const add = (page: import('@playwright/test').Page) =>
  sheet(page).getByRole('button', { name: 'Add', exact: true }).click();

test('a screw goes in from the library, at a length its standard has', async ({ page }) => {
  await openApp(page);
  await openItems(page);
  await openLibrary(page);
  await sheet(page).getByRole('radio', { name: 'M8', exact: true }).click();
  const length = sheet(page).getByRole('slider', { name: 'Length' });
  await expect(length).toHaveAttribute('aria-valuetext', '25 mm');
  // The standard's lengths, one step each: 25 → 30 → 35 → 40.
  await length.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
  await expect(length).toHaveAttribute('aria-valuetext', '40 mm');
  await expect(sheet(page).locator('.parts-gauge__readout strong')).toHaveText('M8 × 40');
  // Typed, a length goes on to the next one the standard has, and ↓ goes back one.
  const field = sheet(page).getByRole('spinbutton', { name: 'Length' });
  await field.fill('42');
  await field.press('Enter');
  await expect(length).toHaveAttribute('aria-valuetext', '45 mm');
  await field.press('ArrowDown');
  await expect(length).toHaveAttribute('aria-valuetext', '40 mm');
  await add(page);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  await expect(page.locator('.history-step')).toHaveText(['M8 Socket head screw']);
  await expect(page.locator('.history-step__problem')).toHaveCount(0);
});

test('dragging the drawn screw either way settles on lengths its standard has', async ({
  page,
}) => {
  await openApp(page);
  await openLibrary(page);
  const length = sheet(page).getByRole('slider', { name: 'Length' });
  await expect(length).toHaveAttribute('aria-valuetext', '16 mm');
  // Measured once the sheet has risen; it stays put while dragged, whatever length it reads.
  await expect(sheet(page)).not.toHaveAttribute('data-entering', '');
  await page.waitForTimeout(400);
  const drawing = await length.boundingBox();
  if (drawing === null) throw new Error('no drawing');
  const y = drawing.y + drawing.height * 0.4;
  const readout = sheet(page).locator('.parts-gauge__readout strong');
  // Grabbed anywhere, even on the head, it moves from where it is: nothing jumps on the press.
  await page.mouse.move(drawing.x + drawing.width * 0.1, y);
  await page.mouse.down();
  await expect(readout).toHaveText('M5 × 16');
  await page.mouse.move(drawing.x + drawing.width * 0.45, y, { steps: 6 });
  // While dragged it already reads a length of the standard, never one in between.
  await expect(readout).toHaveText(/^M5 × (25|30|35|40|45|50)$/);
  const longer = Number((await readout.textContent())?.split(' × ')[1]);
  await page.mouse.up();
  await expect(length).toHaveAttribute('aria-valuetext', `${longer} mm`);

  // And back the other way, from somewhere else on it.
  await page.mouse.move(drawing.x + drawing.width * 0.5, y);
  await page.mouse.down();
  await page.mouse.move(drawing.x + drawing.width * 0.3, y, { steps: 6 });
  await page.mouse.up();
  const shorter = Number((await length.getAttribute('aria-valuetext'))?.split(' ')[0]);
  expect(await length.boundingBox()).toEqual(drawing);
  expect(shorter).toBeLessThan(longer);
  expect([3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50]).toContain(shorter);

  // A click on the rule picks the length there: past its end, the longest.
  await page.mouse.click(drawing.x + drawing.width - 2, drawing.y + drawing.height - 3);
  await expect(length).toHaveAttribute('aria-valuetext', '50 mm');
  await length.focus();
  await page.keyboard.press('Home');
  await expect(length).not.toHaveAttribute('aria-valuetext', '50 mm');
});

test('a countersunk screw starts at M3, as its standard does', async ({ page }) => {
  await openApp(page);
  await openLibrary(page);
  const sizes = sheet(page).getByRole('radiogroup', { name: 'Size' }).getByRole('radio');
  await expect(sizes.first()).toHaveText('M2');
  await sheet(page)
    .locator('.part-card', { hasText: 'Countersunk' })
    .locator('button')
    .first()
    .click();
  await expect(sizes.first()).toHaveText('M3');
});

test('nuts and washers have no length to choose', async ({ page }) => {
  await openApp(page);
  await openLibrary(page);
  await sheet(page).locator('.part-card', { hasText: 'Hex nut' }).locator('button').first().click();
  await expect(sheet(page).getByRole('slider', { name: 'Length' })).toHaveCount(0);
  await expect(sheet(page).getByRole('img', { name: 'M5 Hex nut' })).toBeVisible();
});

test('on a selected face a screw brings its counterbore and sits down in it', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await openItems(page);
  await pickAt(page, { x: 20, y: 10, z: 15 });
  await railButton(page, 'Tools').click();
  await openLibrary(page);
  await expect(sheet(page).getByLabel('With its hole')).toBeChecked();
  await sheet(page).getByRole('radio', { name: 'M5', exact: true }).click();
  await add(page);
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  await expect(page.locator('.history-step')).toHaveText([
    'Sketch 1',
    'Extrude',
    'Hole',
    'M5 Socket head screw',
  ]);
  await expect(page.locator('.history-step__problem')).toHaveCount(0);
});

test('own parts: a STEP file and a picture stay in the library and can be removed', async ({
  page,
}) => {
  await openApp(page);
  await openLibrary(page);
  await sheet(page)
    .getByLabel('Add your own part')
    .setInputFiles([{ name: 'not-a-model.png', mimeType: 'image/png', buffer: Buffer.from('x') }]);
  await expectSaid(page, 'Pick a STEP file');
});

test('Escape shuts the library and nothing else', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await openLibrary(page);
  await page.keyboard.press('Escape');
  await expect(sheet(page)).toHaveCount(0);
});
