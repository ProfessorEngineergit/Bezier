/**
 * Nothing sticks out, touches an edge, is cut off or lies on another floating surface, on the
 * screens where that went wrong before: the right rail's labels, a tool's bar beside a docked panel,
 * each workspace's top bar, Visualize's material panel and the Settings choices.
 */

import type { Page } from '@playwright/test';
import { addBox, openApp, railButton } from '../app.js';
import { expect, test } from '../fixtures.js';
import { misfits } from './fit.js';

async function toWorkspace(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: /Workspace:/ }).click();
  await page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByRole('button', { name: `Workspace: ${name}` })).toBeVisible();
}

async function expectFits(page: Page): Promise<void> {
  // Panels slide in; measure once they stand still.
  await page.waitForTimeout(400);
  expect(await misfits(page)).toEqual([]);
}

test('modelling: a tool bar and a docked panel side by side, both whole', async ({ page }) => {
  await openApp(page);
  await addBox(page);
  await expectFits(page);
  await railButton(page, 'Section View').click();
  await expectFits(page);
});

test('the right rail labels stand on their buttons', async ({ page }) => {
  await openApp(page);
  const buttons = page.locator('.rail--right .rail__icons .rail__icon');
  const labels = page.locator('.rail--right .rail__labels > *');
  const count = await buttons.count();
  expect(await labels.count()).toBe(count);
  for (let i = 0; i < count; i++) {
    const button = await buttons.nth(i).boundingBox();
    const label = await labels.nth(i).boundingBox();
    expect(Math.abs((label?.height ?? 0) - (button?.height ?? 0))).toBeLessThanOrEqual(1);
    expect(Math.abs((label?.y ?? 0) - (button?.y ?? 0))).toBeLessThanOrEqual(1);
  }
});

for (const name of ['Simulation', 'Visualize', 'Drawings']) {
  test(`${name}: its bars and panels do not overlap`, async ({ page }) => {
    await openApp(page);
    await addBox(page);
    await page.keyboard.press('Escape');
    await toWorkspace(page, name);
    await expectFits(page);
  });
}

test('Settings: every choice shows its whole label', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Workspace: Modeling' }).waitFor();
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Appearance', exact: true }).click();
  await expectFits(page);
});
