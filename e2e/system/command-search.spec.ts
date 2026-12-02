/**
 * ⌘K is one field for everything: the wiki's articles as before (Enter opens the first), and under
 * them the rail's commands by name, which start the same command the rail would. What is picked
 * offers its own actions first. Escape closes it.
 */

import type { Page } from '@playwright/test';
import { addBox, openApp, openItems } from '../app.js';
import { expect, test } from '../fixtures.js';

const search = (page: Page) => page.getByRole('dialog', { name: 'Search the wiki' });
const commands = (page: Page) => search(page).getByRole('listbox', { name: 'Commands' });

async function boxReady(page: Page) {
  await openApp(page);
  await addBox(page);
  // Out of the extrude, as after any finished command.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
}

test('the command search starts a rail command by name and closes with Escape', async ({
  page,
}) => {
  await boxReady(page);
  await page.keyboard.press('ControlOrMeta+K');
  await expect(search(page).getByRole('textbox')).toBeFocused();
  await page.keyboard.type('sect');
  await commands(page).getByRole('option', { name: 'Section View' }).click();
  await expect(search(page)).toBeHidden();
  await expect(page.locator('[aria-label="Section View"]').first()).toBeVisible();

  // A command inside a tool's flyout is found too, without opening the tool first.
  await page.keyboard.press('ControlOrMeta+K');
  // The field takes the focus a frame after it opens, from the panel that just appeared.
  await expect(search(page).getByRole('textbox')).toBeFocused();
  await page.keyboard.type('shell');
  await expect(commands(page).getByRole('option', { name: /^Shell/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(search(page)).toBeHidden();
});

test('what is picked offers its own actions first', async ({ page }) => {
  // The Items list of the design system, as people use it (history off, as by default).
  await page.addInitScript(() => {
    const key = 'bezier.preferences';
    const stored = JSON.parse(window.localStorage.getItem(key) ?? '{}') as {
      values?: Record<string, unknown>;
    } & Record<string, unknown>;
    const values = stored.values ?? stored;
    values.showHistory = false;
    window.localStorage.setItem(key, JSON.stringify(stored.values ? stored : values));
  });
  await boxReady(page);
  await openItems(page);
  await page.locator('.tree-row[data-kind="body"]').first().click();

  await page.keyboard.press('ControlOrMeta+K');
  await expect(search(page).getByRole('textbox')).toBeFocused();
  await page.keyboard.type('isolate');
  await expect(commands(page).getByRole('option').first()).toContainText('Body 1');
});
