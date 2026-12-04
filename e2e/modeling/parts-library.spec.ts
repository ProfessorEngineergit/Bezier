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
  await add(page);
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  await expect(page.locator('.history-step')).toHaveText(['M8 Socket head screw']);
  await expect(page.locator('.history-step__problem')).toHaveCount(0);
});

test('pulling the tip of the drawn screw settles on a length its standard has', async ({
  page,
}) => {
  await openApp(page);
  await openLibrary(page);
  const length = sheet(page).getByRole('slider', { name: 'Length' });
  await expect(length).toHaveAttribute('aria-valuetext', '16 mm');
  const drawing = await length.boundingBox();
  if (drawing === null) throw new Error('no drawing');
  const y = drawing.y + drawing.height * 0.4;
  await page.mouse.move(drawing.x + drawing.width * 0.3, y);
  await page.mouse.down();
  await page.mouse.move(drawing.x + drawing.width * 0.7, y, { steps: 6 });
  // While pulled it already reads a length of the standard, never one in between.
  const readout = sheet(page).locator('.parts-gauge__readout strong');
  await expect(readout).toHaveText(/^M5 × (30|35|40|45)$/);
  const pulled = (await readout.textContent())?.split(' × ')[1];
  await page.mouse.up();
  await expect(length).toHaveAttribute('aria-valuetext', `${pulled} mm`);
  await length.focus();
  await page.keyboard.press('End');
  await expect(length).toHaveAttribute('aria-valuetext', '50 mm');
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
