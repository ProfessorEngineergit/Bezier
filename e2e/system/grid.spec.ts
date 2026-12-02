/**
 * The design system's grid, measured on the gallery (`/?system`) in every density, interface scale
 * and theme. A part that drifts off the grid at any combination fails here, before a screen uses it.
 */

import { expect, test } from '../fixtures.js';
import { measurePanels } from './measure.js';

const DENSITIES = ['comfortable', 'compact'] as const;
const SCALES = ['small', 'default', 'large'] as const;
const THEMES = ['dark', 'light'] as const;

for (const density of DENSITIES) {
  for (const scale of SCALES) {
    for (const theme of THEMES) {
      test(`panels sit on the grid: ${density}, ${scale}, ${theme}`, async ({ page }) => {
        await page.goto(`/?system&density=${density}&scale=${scale}&theme=${theme}`);
        await expect(page.locator('.bz-panel').first()).toBeVisible();
        const reports = await measurePanels(page);
        expect(reports.length).toBeGreaterThanOrEqual(3);
        // Once at rest and once scrolled, so the thumb and the fades are measured too.
        await page
          .locator('.bz-scroll__view')
          .first()
          .evaluate((view) => {
            view.scrollTop = 160;
          });
        const scrolled = await measurePanels(page);
        const problems = [...reports, ...scrolled].flatMap((r) =>
          r.problems.map((p) => `${r.label}: ${p}`),
        );
        expect([...new Set(problems)]).toEqual([]);
      });
    }
  }
}

test('the scroll thumb shows the position and the edges fade only where more lies beyond', async ({
  page,
}) => {
  await page.goto('/?system');
  const area = page.locator('.bz-scroll').first();
  await expect(area).not.toHaveAttribute('data-more-above', '');
  await expect(area).toHaveAttribute('data-more-below', '');
  const view = area.locator('.bz-scroll__view');
  await view.evaluate((v) => {
    v.scrollTop = v.scrollHeight;
  });
  await expect(area).toHaveAttribute('data-more-above', '');
  await expect(area).not.toHaveAttribute('data-more-below', '');
});

test('the measurement catches a band, a title and an icon that are 2 px off', async ({ page }) => {
  await page.goto('/?system');
  await expect(page.locator('.bz-panel').first()).toBeVisible();
  await page.addStyleTag({
    content: `
      [aria-label="History"] .bz-row:nth-of-type(2) { margin-left: calc(var(--grid-inset) + 2px); }
      [aria-label="Extrude"] .bz-panel__title { padding-left: 2px; }
      [aria-label="Items"] .bz-row:nth-of-type(3) .bz-row__icon { margin-left: 2px; }
    `,
  });
  const reports = await measurePanels(page);
  const by = (label: string) => reports.find((r) => r.label === label)?.problems.join('\n') ?? '';
  expect(by('History')).toMatch(/bz-row starts at 10, not 8/);
  expect(by('Extrude')).toMatch(/title at 18, icon column at 16/);
  expect(by('Items')).toMatch(/row icon \(depth \d\) at/);
});
