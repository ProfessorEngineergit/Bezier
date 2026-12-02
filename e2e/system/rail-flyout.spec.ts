/**
 * The Tools flyout sits on the rail's rows at every window height: it moves up in whole rows to fit
 * the window, so its icons stay level with the rail's (audit S11, 2026-12-01).
 */

import { addBox, openApp, railButton } from '../app.js';
import { expect, test } from '../fixtures.js';

for (const height of [700, 800, 900, 1100]) {
  test(`the Tools flyout's icons are on the rail's rows at ${String(height)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height });
    await openApp(page);
    await addBox(page);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    if ((await page.locator('.rail__flyout').count()) === 0)
      await railButton(page, 'Tools').click();
    await expect(page.locator('.rail__flyout')).toBeVisible();
    // Let the flyout settle where it fits.
    await page.waitForTimeout(300);
    const offset = await page.evaluate(() => {
      const fly = document.querySelector('.rail__flyout');
      const band = fly?.parentElement?.closest('.rail__icons');
      if (!fly || !band) return null;
      const centre = (b: Element) => {
        const r = b.getBoundingClientRect();
        return r.top + r.height / 2;
      };
      const pitch = (() => {
        const items = [
          ...band.querySelectorAll(':scope > .rail__slot .rail__icon, :scope > .rail__icon'),
        ];
        const a = items[0];
        const b = items[1];
        return a && b ? centre(b) - centre(a) : 0;
      })();
      const railRow = [...band.querySelectorAll('.rail__icon')].filter((b) => !fly.contains(b))[0];
      const flyIcons = [...fly.querySelectorAll('.rail__icon')];
      if (!railRow || flyIcons.length === 0 || pitch === 0) return null;
      // Every flyout icon's centre, measured against the rail's row grid.
      return Math.max(
        ...flyIcons.map((b) => {
          const d = (((centre(b) - centre(railRow)) % pitch) + pitch) % pitch;
          return Math.min(d, pitch - d);
        }),
      );
    });
    expect(offset).not.toBeNull();
    expect(offset ?? 99).toBeLessThanOrEqual(1);
  });
}
