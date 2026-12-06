/**
 * Collaboration against a real Bezier server (ADR 0015): enabling it, creating an account, sharing
 * a project, both users editing it at once and seeing each other's changes, branching and merging,
 * and read-only access for a reader and a link. Two browser contexts act as two devices with
 * separate storage and identities.
 */

import { type ChildProcess, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from '@playwright/test';
import { addBox, choose, expectSaid, onBeta, openApp, openItems, railButton } from '../app.js';
import { expect, test } from '../fixtures.js';
import { measurePanels } from '../system/measure.js';

/** One server per running worker: Chromium and WebKit run at once and must not share one. */
const BASE_PORT = 18_950;
let SERVER = '';
const CODE = 'e2e-enrollment-code-for-collab';
let server: ChildProcess;
let data = '';

test.describe.configure({ mode: 'serial' });

// On beta, where these tests were written; working together itself is on every channel.
test.beforeEach(async ({ page }) => onBeta(page));

test.beforeAll(async () => {
  const port = BASE_PORT + test.info().parallelIndex * 10;
  SERVER = `http://127.0.0.1:${port}`;
  data = mkdtempSync(join(tmpdir(), 'bezier-e2e-sync-'));
  server = spawn('node', ['apps/sync-server/server/main.ts', 'serve'], {
    env: {
      ...process.env,
      NODE_NO_WARNINGS: '1',
      BEZIER_SYNC_DATA: data,
      BEZIER_SYNC_PORT: String(port),
      BEZIER_SYNC_ENROLLMENT: CODE,
      // Every test browser comes from this one address.
      BEZIER_SYNC_PUBLIC_RATE: '1000',
    },
    stdio: 'ignore',
  });
  await expect
    .poll(
      () =>
        fetch(`${SERVER}/v1/health`)
          .then((r) => r.status)
          .catch(() => 0),
      {
        timeout: 15_000,
      },
    )
    .toBe(200);
});

test.afterAll(() => {
  server.kill();
  rmSync(data, { recursive: true, force: true });
});

async function collaborationSettings(page: Page): Promise<void> {
  await page
    .getByRole('navigation', { name: 'More' })
    .getByRole('button', { name: 'Settings' })
    .click();
  await page
    .getByRole('navigation', { name: 'Preference sections' })
    .getByRole('button', { name: /^Collaboration/ })
    .click();
}

async function switchOn(page: Page, name: string, machine: string): Promise<void> {
  await collaborationSettings(page);
  await page.getByRole('switch', { name: 'Collaboration' }).check();
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Your name').blur();
  await page.getByLabel('This machine').fill(machine);
  await page.getByLabel('This machine').blur();
}

async function device(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await onBeta(page);
  // A fresh device: the fixtures did not mark Nib as met here, so his greeting would cover the
  // window.
  await page.addInitScript(() => {
    if (window !== window.top) return;
    localStorage.setItem('bezier.nib', JSON.stringify({ met: true, guides: [] }));
    localStorage.setItem(
      'bezier.nib.offered',
      JSON.stringify(['design', 'visualize', 'drawings', 'simulation']),
    );
  });
  page.on('pageerror', (error) => console.error(`[second device] ${error.message}`));
  return page;
}

async function rename(page: Page, name: string): Promise<void> {
  await page.locator('.titlebar__name').click();
  await page.getByLabel('Project name').fill(name);
  await page.getByLabel('Project name').press('Enter');
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
}

async function connect(page: Page, name: string, machine: string): Promise<void> {
  await switchOn(page, name, machine);
  await page.getByRole('button', { name: /Create an account/ }).click();
  await page.getByLabel('Server', { exact: true }).fill(SERVER);
  await page.getByLabel('Enrollment code').fill(CODE);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByTestId('collab-user-id')).toHaveText(/^[0-9a-f]{32}$/);
}

async function joinWith(page: Page, invite: string, name: string, machine: string) {
  await page.goto('/');
  await expect(page.locator('.library[data-loaded]')).toBeVisible();
  await switchOn(page, name, machine);
  await page.getByRole('button', { name: /I have an invite link/ }).click();
  await page.getByLabel('Invite link').fill(invite);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByTestId('shared-vault')).not.toHaveCount(0);
}

/**
 * Shares the first project on the start page from its menu and makes a link of the kind asked
 * (ShareDialog.tsx: the first link shares the project); returns its name and the link.
 */
async function shareFirst(
  page: Page,
  access: 'Can edit' | 'Can view and comment' = 'Can edit',
): Promise<{ name: string; link: string }> {
  await page.getByRole('button', { name: 'All Projects' }).first().click();
  const tile = page.locator('.tile').first();
  const name = (await tile.locator('.tile__name').textContent()) ?? '';
  await tile.getByRole('button', { name: 'More options' }).click();
  await page.getByRole('menuitem', { name: 'Share…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Share project' });
  await dialog.getByRole('radio', { name: access }).check();
  // The old read-only link: anyone with it, no name.
  if (access === 'Can view and comment')
    await dialog.getByRole('radio', { name: 'Anyone with the link' }).check();
  await dialog.getByTestId('make-share-link').click();
  await expect(dialog.getByTestId('share-link')).toHaveValue(/#(join|view)=/, { timeout: 30_000 });
  const link = await dialog.getByTestId('share-link').inputValue();
  await dialog.getByRole('button', { name: 'Done' }).click();
  return { name, link };
}

/** Opens a shared project from the start page, like any other project. */
async function openProject(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'All Projects' }).first().click();
  const tile = page.locator('.tile[data-shared]').filter({ hasText: name });
  await expect(tile).toBeVisible({ timeout: 30_000 });
  await tile.locator('.tile__face').click();
  await expect(page.locator('canvas.viewport')).toBeVisible();
  await expect(page.locator('html[data-busy]')).toHaveCount(0);
}

test('two people work in one project at the same time, and branch from a change', async ({
  page,
  browser,
}) => {
  // Alice has a local project and collaboration off.
  await openApp(page);
  await addBox(page);
  await page.getByRole('button', { name: 'Projects' }).click();
  await expect(page.locator('.library')).toBeVisible();

  await collaborationSettings(page);
  // While off, the page explains the feature, and Shared on the start page holds only the way to it.
  await expect(page.getByRole('heading', { name: 'Work on one model together.' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Shared' }).getByRole('button')).toHaveText([
    'Collaboration',
  ]);
  await connect(page, 'Alice', 'Workshop PC');

  // Shared from the project's menu, with an invite for Bob created in the same dialog.
  const { name: project, link: invite } = await shareFirst(page);
  expect(invite).toMatch(/#join=/);
  await expect(page.locator('.tile[data-shared]')).toContainText('Shared');

  // Bob joins with the link: the project is listed among his and opens like any other.
  const bob = await device(browser);
  await joinWith(bob, invite, 'Bob', 'Bob’s MacBook');
  await openProject(bob, project);
  // On Main nothing follows the name; a branch would.
  await expect(bob.locator('.titlebar__name')).toHaveText(project);
  await expect(bob.getByTestId('project-line')).toHaveCount(0);

  // Alice opens it too and sees Bob present.
  await openProject(page, project);
  await expect(page.getByTestId('project-people')).toContainText('Bob', { timeout: 30_000 });
  await expect(page.getByTestId('project-people')).toContainText('Bob’s MacBook');
  await page.screenshot({ path: test.info().outputPath('live-people.png') });
  // Pointing at the badges unfolds everyone under them.
  await page.getByTestId('project-people').hover();
  await expect(page.locator('.collab-avatars__list')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: test.info().outputPath('live-people-open.png') });
  await page.mouse.move(10, 400);

  // Bob renames it; Alice's open project updates without reopening.
  await rename(bob, 'Bracket');
  await expect(page.locator('.titlebar__name')).toHaveText('Bracket', { timeout: 15_000 });
  // And the other way round.
  await rename(page, 'Bracket v2');
  await expect(bob.locator('.titlebar__name')).toHaveText('Bracket v2', { timeout: 15_000 });

  // Alice branches from before Bob's rename to try her own, from History.
  await railButton(page, 'History').click();
  const changes = page.getByTestId('project-changes');
  // The history is a list; a change's own actions are in its menu.
  const bobs = changes
    .getByRole('listbox', { name: 'Recent changes' })
    .getByRole('option')
    .filter({ hasText: 'Bob' })
    .first();
  await expect(bobs).toBeVisible();
  await bobs.click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Branch from before' }).click();
  // A name is ready and selected; typed over and Enter starts it.
  const name = changes.getByRole('textbox', { name: 'Name' });
  await expect(name).toBeFocused();
  await name.fill('idea');
  await name.press('Enter');
  // The title bar says which line this is, after the name and without naming it twice.
  await expect(page.getByTestId('project-line')).toHaveText('/idea', { timeout: 20_000 });
  await expect(page.locator('.titlebar__name')).toHaveText(project);
  // A change on the branch: name the extrusion, in Items with History shut.
  await railButton(page, 'History').click();
  await expect(page.getByTestId('project-changes')).toHaveCount(0);
  await openItems(page);
  await page.locator('.history-step', { hasText: 'Extrude' }).dblclick();
  await page.locator('.history-step .bz-row__rename').fill('Base Plate');
  await page.locator('.history-step .bz-row__rename').press('Enter');
  await expect(page.locator('.history-step', { hasText: 'Base Plate' })).toBeVisible();

  // The map of lines: Alice is on the branch, Bob on Main, live.
  // History shut and opened again, so it reads the lines afresh.
  const reread = async () => {
    await railButton(page, 'History').click();
    await expect(page.getByTestId('project-changes')).toHaveCount(0);
    await railButton(page, 'History').click();
  };
  await page.getByTestId('project-line').click();
  const lines = page.getByRole('listbox', { name: 'Lines of this project' });
  await expect(lines.getByRole('option')).toHaveCount(2, { timeout: 15_000 });
  await expect(lines.getByRole('option', { name: /idea/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(lines.getByRole('option', { name: /idea/ })).toContainText('You');
  // Bob shows on Main once the panel reads presence again; reopened until his heartbeat is in.
  await expect(async () => {
    await reread();
    await expect(lines.getByRole('option', { name: /Main/ })).toContainText('B', {
      timeout: 2_000,
    });
  }).toPass({ timeout: 30_000 });
  // Pointing at Merge draws the bend back into Main and says what goes in, before anything is sent.
  const merge = page.getByRole('button', { name: /^Merge into/ });
  await merge.hover();
  await expect(page.locator('.branch-map__preview')).toHaveCount(1);
  await expect(page.getByTestId('project-changes')).toContainText('One change goes into Main');
  await page.getByTestId('project-changes').screenshot({
    path: test.info().outputPath('lines-before-merge.png'),
  });

  // Merge: the branch's change lands in the project Bob has open.
  await merge.click();
  await expect(page.getByTestId('project-changes')).toContainText('Merged');
  await expect(
    page.getByTestId('project-changes').getByRole('button', { name: 'Undo' }),
  ).toBeVisible();
  // Read again, the map has the merge as a stop on Main.
  await reread();
  await expect(page.locator('.branch-map__merge')).toHaveCount(1, { timeout: 15_000 });
  await page.getByTestId('project-changes').screenshot({
    path: test.info().outputPath('lines-after-merge.png'),
  });
  // On the grid of the History panel it is part of.
  const reports = await measurePanels(page, '.history-panel');
  expect(reports.flatMap((r) => r.problems)).toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByTestId('project-changes').screenshot({
    path: test.info().outputPath('lines-after-merge-dark.png'),
  });
  await page.emulateMedia({ colorScheme: 'light' });
  // Main is the way back: one click on its line. It has the name Alice gave it before branching.
  await lines.getByRole('option', { name: /Main/ }).click();
  await expect(page.locator('.titlebar__name')).toHaveText('Bracket v2', { timeout: 20_000 });
  await expect(page.getByTestId('project-line')).toHaveCount(0);
  // Bob's project updates live, and its history shows who did what.
  await railButton(bob, 'History').click();
  const latest = bob
    .getByTestId('project-changes')
    .getByRole('listbox', { name: 'Recent changes' })
    .getByRole('option')
    .first();
  await expect(latest).toContainText('Alice', { timeout: 15_000 });
  await expect(latest).toContainText('Base Plate');
  await bob.screenshot({ path: test.info().outputPath('live-changes.png') });

  await bob.context().close();
});

test('a reader follows a shared project and cannot change it', async ({ page, browser }) => {
  await openApp(page);
  await addBox(page);
  await page.getByRole('button', { name: 'Projects' }).click();
  await connect(page, 'Alice', 'Workshop PC');
  // The Share dialog's links are to edit or to look; a reader in the vault is invited from the
  // vault's People, as before.
  const { name: project } = await shareFirst(page);
  await page.getByTestId('shared-vault').first().click();
  await page.getByRole('button', { name: 'People' }).click();
  await choose(page.getByLabel('Invite as'), 'Can view');
  await page.getByTestId('make-invite').click();
  const invite = await page.getByTestId('invite-link').inputValue();

  const carol = await device(browser);
  await joinWith(carol, invite, 'Carol', 'Office');
  await openProject(carol, project);
  await expectSaid(carol, 'View only');
  await expect(carol.getByTestId('project-state')).toHaveText('View only');

  // An edit is refused, with a reason.
  await rename(carol, 'Mine now');
  await expectSaid(carol, 'shared with you to look at');

  // Alice's edits reach the reader live.
  await openProject(page, project);
  await rename(page, 'Plate');
  await expect(carol.locator('.titlebar__name')).toHaveText('Plate', { timeout: 15_000 });
  await carol.context().close();
});

test('a read-only link opens in Bezier without an account, to look at only', async ({
  page,
  browser,
}) => {
  await openApp(page);
  await addBox(page);
  await page.getByRole('button', { name: 'Projects' }).click();
  await connect(page, 'Alice', 'Workshop PC');
  const { name: project, link } = await shareFirst(page, 'Can view and comment');
  expect(link).toMatch(/#view=/);

  // Dave has no account: collaboration on, no server, only the link.
  const dave = await device(browser);
  await dave.goto('/');
  await expect(dave.locator('.library[data-loaded]')).toBeVisible();
  await switchOn(dave, 'Dave', 'Laptop');
  await dave.getByRole('button', { name: 'Open a shared link' }).click();
  await dave.getByLabel('Shared link', { exact: true }).fill(link);
  await dave.getByLabel('Shared link', { exact: true }).press('Enter');
  await expect(dave.getByTestId('shared-vault')).toContainText('View only');
  await expect(dave.getByRole('button', { name: 'People' })).toHaveCount(0);
  await openProject(dave, project);
  await expectSaid(dave, 'View only');
  await rename(dave, 'Not allowed');
  await expectSaid(dave, 'shared with you to look at');
  await dave.context().close();
});
