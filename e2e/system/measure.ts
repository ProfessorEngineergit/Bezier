/**
 * Measures whether a panel sits on the design system's grid, in the page. Used by the gallery test
 * and by tests of real panels: the same edges for fields and rows, one icon column, one text column,
 * one trailing edge, a gap between filled bands, concentric radii, indents of one step, and a
 * scroll thumb beside the rows rather than on them.
 *
 * Returns the problems it found, each with the numbers, so a failure says what moved and by how
 * much. Visible shapes are measured, not hit areas: a button's hit area may overhang its icon.
 */

import type { Page } from '@playwright/test';

export interface PanelReport {
  label: string;
  problems: string[];
}

export async function measurePanels(page: Page, selector = '.bz-panel'): Promise<PanelReport[]> {
  return page.evaluate((selector) => {
    const TOLERANCE = 0.5;
    const box = (el: Element) => el.getBoundingClientRect();
    const px = (value: string) => Number.parseFloat(value) || 0;
    const root = getComputedStyle(document.documentElement);
    const token = (name: string) => px(root.getPropertyValue(name));
    const inset = token('--grid-inset');
    const pad = token('--grid-pad');
    const gap = token('--grid-gap');
    const icon = token('--grid-icon');
    const indent = token('--grid-indent');
    const shown = (el: Element) => {
      const r = box(el);
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden';
    };
    const near = (a: number, b: number) => Math.abs(a - b) <= TOLERANCE;
    /** Where text actually starts: its first glyph, not its box (padding moves the one, not the other). */
    const textLeft = (el: Element): number => {
      if (el instanceof HTMLInputElement) {
        return (
          box(el).left +
          px(getComputedStyle(el).paddingLeft) +
          px(getComputedStyle(el).borderLeftWidth)
        );
      }
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if ((node.textContent ?? '').trim() === '') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getClientRects()[0];
        if (rect !== undefined) return rect.left;
      }
      return box(el).left + px(getComputedStyle(el).paddingLeft);
    };
    const r1 = (n: number) => Math.round(n * 10) / 10;

    const reports: PanelReport[] = [];
    for (const panel of document.querySelectorAll(selector)) {
      const problems: string[] = [];
      const P = box(panel);
      const style = getComputedStyle(panel);
      const left = P.left + px(style.borderLeftWidth);
      const right = P.right - px(style.borderRightWidth);
      const bandLeft = left + inset;
      const bandRight = right - inset;
      const iconColumn = bandLeft + pad;
      const textColumn = iconColumn + icon + gap;
      const trailingEdge = bandRight - pad;
      // Rows scrolled out of view are still laid out; only those inside the panel count.
      const visible = (el: Element) =>
        shown(el) && box(el).bottom > P.top && box(el).top < P.bottom;

      // Bands and fields: one left and one right edge.
      const bands = [
        ...panel.querySelectorAll(
          ':scope > .bz-field, :scope > .bz-segment, :scope > .bz-buttons, .bz-row, :scope > .bz-setting',
        ),
      ].filter(visible);
      for (const band of bands) {
        const B = box(band);
        const name = band.className.split(' ')[0];
        if (!near(B.left, bandLeft))
          problems.push(`${name} starts at ${r1(B.left - left)}, not ${inset}`);
        if (!near(B.right, bandRight))
          problems.push(`${name} ends ${r1(right - B.right)} from the edge, not ${inset}`);
      }

      // The icon column: title, the field's icon, top-level row icons.
      const title = panel.querySelector(':scope > .bz-panel__head .bz-panel__title');
      if (title !== null && shown(title) && !near(textLeft(title), iconColumn)) {
        problems.push(
          `title at ${r1(textLeft(title) - left)}, icon column at ${r1(iconColumn - left)}`,
        );
      }
      for (const field of panel.querySelectorAll(':scope > .bz-field')) {
        const lens = field.querySelector(':scope > .bz-icon');
        if (lens !== null && !near(box(lens).left, iconColumn)) {
          problems.push(
            `field icon at ${r1(box(lens).left - left)}, icon column at ${r1(iconColumn - left)}`,
          );
        }
        const input = field.querySelector('.bz-field__input');
        const textStart = lens !== null ? textColumn : iconColumn;
        if (input !== null && !near(textLeft(input), textStart)) {
          problems.push(
            `field text at ${r1(textLeft(input) - left)}, text column at ${r1(textStart - left)}`,
          );
        }
      }
      for (const row of panel.querySelectorAll('.bz-row')) {
        if (!visible(row)) continue;
        const depth = px(getComputedStyle(row).getPropertyValue('--depth'));
        const glyph = row.querySelector(':scope > .bz-row__icon');
        const expected = iconColumn + depth * indent;
        if (glyph !== null && !near(box(glyph).left, expected)) {
          problems.push(
            `row icon (depth ${depth}) at ${r1(box(glyph).left - left)}, expected ${r1(expected - left)}`,
          );
        }
        const name = row.querySelector(':scope > .bz-row__name, :scope > .bz-row__rename');
        const nameAt = glyph !== null ? expected + icon + gap : expected;
        if (
          name !== null &&
          name.classList.contains('bz-row__name') &&
          !near(textLeft(name), nameAt)
        ) {
          problems.push(
            `row name (depth ${depth}) at ${r1(textLeft(name) - left)}, expected ${r1(nameAt - left)}`,
          );
        }
        // Trailing: the right edge of what is drawn, icons rather than their buttons.
        const trail = row.querySelector(':scope > .bz-row__trail');
        if (trail !== null) {
          const drawn = [...trail.querySelectorAll('*')].filter(
            (k) => shown(k) && !k.matches('.bz-icon-button, .bz-row__quiet, .bz-row__actions'),
          );
          if (drawn.length > 0) {
            const end = Math.max(...drawn.map((k) => box(k).right));
            if (!near(end, trailingEdge)) {
              problems.push(
                `row trail ends ${r1(right - end)} from the edge, not ${r1(right - trailingEdge)}`,
              );
            }
          }
        }
        // Concentric: the band's radius is the panel's minus the inset.
        const radius = px(getComputedStyle(row).borderTopLeftRadius);
        const panelRadius = px(style.borderTopLeftRadius);
        if (!near(radius, panelRadius - inset)) {
          problems.push(
            `row radius ${radius}, panel ${panelRadius} − inset ${inset} = ${panelRadius - inset}`,
          );
        }
      }

      // The head's last icon and a field's trailing chevron end on the trailing edge too.
      const headIcons = [...panel.querySelectorAll(':scope > .bz-panel__head .bz-icon')].filter(
        shown,
      );
      const lastHead = headIcons.at(-1);
      if (lastHead !== undefined && !near(box(lastHead).right, trailingEdge)) {
        problems.push(
          `head's last icon ends ${r1(right - box(lastHead).right)} from the edge, not ${r1(right - trailingEdge)}`,
        );
      }
      for (const chevron of panel.querySelectorAll(':scope > .bz-field > .bz-chevron')) {
        if (!near(box(chevron).right, trailingEdge)) {
          problems.push(
            `field chevron ends ${r1(right - box(chevron).right)} from the edge, not ${r1(right - trailingEdge)}`,
          );
        }
      }

      // Filled bands never touch.
      const filled = [...panel.querySelectorAll('.bz-row')]
        .filter(visible)
        .filter((row) => getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)')
        .sort((a, b) => box(a).top - box(b).top);
      for (let i = 1; i < filled.length; i++) {
        const space = box(filled[i] as Element).top - box(filled[i - 1] as Element).bottom;
        if (space < 1 && space > -box(filled[i] as Element).height)
          problems.push(`filled bands touch (${r1(space)} px apart)`);
      }

      // The thumb lies in the inset, right of the bands.
      for (const thumb of panel.querySelectorAll('.bz-scroll__thumb')) {
        if (!shown(thumb)) continue;
        if (box(thumb).left < bandRight - TOLERANCE) {
          problems.push(
            `scroll thumb starts at ${r1(box(thumb).left - left)}, on the bands (they end at ${r1(bandRight - left)})`,
          );
        }
        if (box(thumb).right > right + TOLERANCE)
          problems.push('scroll thumb sticks out of the panel');
      }

      reports.push({ label: panel.getAttribute('aria-label') ?? panel.className, problems });
    }
    return reports;
  }, selector);
}
