/** Every project in one file, and back: what stands between a person and a lost browser profile. */

import { addBox, expectSaid, openApp, openItems, pickAt, railButton } from '../app.js';
import { expect, test } from '../fixtures.js';

test('all projects go into one file and come back from it', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Projects' }).click();
  const cards = page.locator('.library [data-doc-id]');
  await expect(cards.first()).toBeVisible();
  const before = await cards.count();

  await page
    .getByRole('navigation', { name: 'More' })
    .getByRole('button', { name: 'Settings' })
    .click();
  const preferences = page.getByRole('region', { name: 'Preferences' });
  await preferences.getByRole('button', { name: 'Data & Privacy', exact: true }).click();
  const saved = page.waitForEvent('download');
  await preferences.getByRole('button', { name: 'Save backup' }).click();
  const download = await saved;
  expect(download.suggestedFilename()).toMatch(/^Bezier \d{4}-\d{2}-\d{2}\.bezierbackup$/);
  const path = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(path);

  await page.getByRole('navigation', { name: 'Library' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'New Project' }).first().click();
  await expect(page.locator('canvas.viewport')).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await railButton(page, 'File').click();
  await (await chooser).setFiles(path);
  await expectSaid(page, 'Imported');
  await page.getByRole('button', { name: 'Projects' }).click();
  await expect.poll(() => cards.count()).toBeGreaterThan(before);
});

test('a project with a hole and its screw opens from a backup and still builds', async ({
  page,
}) => {
  // The hole keeps a reference to the face it was drilled in; that reference has to survive the
  // way through the file.
  await openApp(page);
  await addBox(page);
  await openItems(page);
  await pickAt(page, { x: 20, y: 10, z: 15 });
  await railButton(page, 'Tools').click();
  await railButton(page, 'Parts').click();
  await railButton(page, 'Library').click();
  const sheet = page.getByRole('region', { name: 'Parts library' });
  await sheet.locator('.parts-sizes label', { hasText: /^M5$/ }).click();
  await sheet.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
  await expect(page.locator('.items-row', { hasText: 'Hole' })).toBeVisible();
  await page.getByRole('button', { name: 'Projects' }).click();
  const cards = page.locator('.library [data-doc-id]');
  await expect(cards.first()).toBeVisible();
  const before = await cards.evaluateAll((all) =>
    all.map((card) => card.getAttribute('data-doc-id')),
  );

  await page
    .getByRole('navigation', { name: 'More' })
    .getByRole('button', { name: 'Settings' })
    .click();
  const preferences = page.getByRole('region', { name: 'Preferences' });
  await preferences.getByRole('button', { name: 'Data & Privacy', exact: true }).click();
  const saved = page.waitForEvent('download');
  await preferences.getByRole('button', { name: 'Save backup' }).click();
  const path = test.info().outputPath('with-hole.bezierbackup');
  await (await saved).saveAs(path);

  await page.getByRole('navigation', { name: 'Library' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'New Project' }).first().click();
  await expect(page.locator('canvas.viewport')).toBeVisible();
  const chooser = page.waitForEvent('filechooser');
  await railButton(page, 'File').click();
  await (await chooser).setFiles(path);
  await expectSaid(page, 'Imported');
  await page.getByRole('button', { name: 'Projects' }).click();
  await expect.poll(() => cards.count()).toBeGreaterThan(before.length);
  const restored = (
    await cards.evaluateAll((all) => all.map((card) => card.getAttribute('data-doc-id')))
  ).filter((id) => !before.includes(id));
  // The restored copy of the project with the hole.
  let opened = false;
  for (const id of restored) {
    await page.locator(`.library [data-doc-id="${id}"] .tile__face`).click();
    await expect(page.locator('canvas.viewport')).toBeVisible();
    await expect(page.locator('html[data-busy]')).toHaveCount(0);
    await openItems(page);
    if ((await page.locator('.items-row', { hasText: 'Hole' }).count()) > 0) {
      await expect(page.locator('.items-row__problem')).toHaveCount(0);
      opened = true;
      break;
    }
    await page.getByRole('button', { name: 'Projects' }).click();
  }
  expect(opened).toBe(true);
});
