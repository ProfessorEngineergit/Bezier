/**
 * Does everything fit? Measures the page as it stands and lists what a person would see as broken:
 * a control sticking out of the surface that holds it, a control touching that surface's edge, text
 * or an icon cut off inside its control, and two floating surfaces lying on top of each other.
 *
 * It runs in the page, so it can be called from any spec at any state (the help pictures call it
 * for every state they capture, with FIT=1).
 */

import type { Page } from '@playwright/test';

export interface Misfit {
  kind: 'outside' | 'edge' | 'cut' | 'overlap';
  /** A short, readable path to the element: its role or class and its text. */
  what: string;
  /** What it sticks out of, touches or overlaps. */
  of: string;
  /** How far, in CSS pixels. */
  by: number;
}

export async function misfits(page: Page): Promise<Misfit[]> {
  return page.evaluate(() => {
    const found: Misfit[] = [];
    const seen = new Set<string>();
    const add = (misfit: Misfit) => {
      const key = `${misfit.kind}|${misfit.what}|${misfit.of}`;
      if (seen.has(key)) return;
      seen.add(key);
      found.push({ ...misfit, by: Math.round(misfit.by * 10) / 10 });
    };

    const name = (el: Element): string => {
      const role = el.getAttribute('role');
      const label =
        el.getAttribute('aria-label') ??
        // biome-ignore lint/performance/useDomNodeTextContent: the rendered first line, hidden text left out.
        (el as HTMLElement).innerText?.trim().split('\n')[0]?.slice(0, 32) ??
        '';
      const cls = [...el.classList].find((c) => !c.includes('--')) ?? el.tagName.toLowerCase();
      return `${role ?? cls}${label ? ` "${label}"` : ''}`;
    };

    const visible = (el: Element): boolean => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return false;
      for (let node: Element | null = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        if (Number(style.opacity) < 0.05) return false;
      }
      return true;
    };

    // A surface is what a person reads as one floating object: a panel, a dialog, a bar, a pill.
    const surfaceSelector = [
      '.bz-panel',
      '[role="dialog"]',
      '.inspection-panel',
      '.collab-avatars__list ul',
      '.bz-floating-bar',
      '.floating-bar',
      '.tool-bar',
      '.rail__icons',
      '.rail__flyout',
      '.titlebar',
      '[data-surface]',
    ].join(',');
    const surfaceOf = (el: Element): Element | null =>
      el.parentElement?.closest(surfaceSelector) ?? null;

    // 1. Controls against the surface that holds them.
    const controls = document.querySelectorAll(
      'button, input, select, textarea, [role="switch"], [role="combobox"], [role="radio"], .bz-segment, .bz-field',
    );
    for (const control of controls) {
      if (!visible(control)) continue;
      const surface = surfaceOf(control);
      if (!surface || !visible(surface)) continue;
      // Controls inside a scrolling list may run past the visible part; that is what scrolling is.
      let scroller: Element | null = control.parentElement;
      let scrolls = false;
      while (scroller && scroller !== surface) {
        const style = getComputedStyle(scroller);
        if (/(auto|scroll)/.test(style.overflowY) || /(auto|scroll)/.test(style.overflowX)) {
          scrolls = true;
          break;
        }
        scroller = scroller.parentElement;
      }
      const box = control.getBoundingClientRect();
      const edge = surface.getBoundingClientRect();
      const out = Math.max(
        edge.left - box.left,
        box.right - edge.right,
        scrolls ? 0 : edge.top - box.top,
        scrolls ? 0 : box.bottom - edge.bottom,
      );
      if (out > 0.5) {
        add({ kind: 'outside', what: name(control), of: name(surface), by: out });
        continue;
      }
      // Touching: closer than 2 px to the surface's edge, inside a surface that has room around
      // its contents (rails and pills hold their buttons edge to edge on purpose).
      if (surface.matches('.rail__icons, .rail__flyout, .titlebar')) continue;
      // Only what draws a surface of its own can be seen touching; a bare hit area cannot.
      const look = getComputedStyle(control);
      const drawn =
        !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(look.backgroundColor) ||
        Number.parseFloat(look.borderTopWidth) > 0;
      if (!drawn) continue;
      const gap = Math.min(
        box.left - edge.left,
        edge.right - box.right,
        scrolls ? Number.POSITIVE_INFINITY : box.top - edge.top,
        scrolls ? Number.POSITIVE_INFINITY : edge.bottom - box.bottom,
      );
      if (gap < 2) add({ kind: 'edge', what: name(control), of: name(surface), by: gap });
    }

    // 2. Text and icons cut off inside their control.
    const texts = document.querySelectorAll(
      'button, [role="combobox"], [role="radio"], [role="tab"], label, .bz-segment__option, .bz-button',
    );
    for (const el of texts) {
      if (!visible(el) || el.closest('.viewcube')) continue;
      const html = el as HTMLElement;
      // Text only: a swatch that hides its colour input inside a circle is clipped on purpose.
      if (
        // biome-ignore lint/performance/useDomNodeTextContent: only text that is drawn can overflow.
        (html.innerText?.trim() ?? '') !== '' &&
        html.scrollWidth > html.clientWidth + 1 &&
        getComputedStyle(html).overflowX !== 'visible'
      ) {
        add({
          kind: 'cut',
          what: name(el),
          of: 'its own width',
          by: html.scrollWidth - html.clientWidth,
        });
      }
      for (const icon of el.querySelectorAll('svg')) {
        if (!visible(icon)) continue;
        // The nearest box that clips.
        let clip: Element | null = icon.parentElement;
        while (clip && clip !== el.parentElement) {
          const style = getComputedStyle(clip);
          if (style.overflow !== 'visible' || style.clipPath !== 'none') break;
          clip = clip.parentElement;
        }
        if (!clip || clip === el.parentElement) continue;
        const a = icon.getBoundingClientRect();
        const b = clip.getBoundingClientRect();
        const out = Math.max(
          b.left - a.left,
          a.right - b.right,
          b.top - a.top,
          a.bottom - b.bottom,
        );
        if (out > 0.5) add({ kind: 'cut', what: `icon in ${name(el)}`, of: name(clip), by: out });
      }
    }

    // 3. Floating surfaces on top of each other. Only outermost surfaces count; menus, tooltips
    //    and modal dialogs are meant to lie above everything.
    const floating = [...document.querySelectorAll(surfaceSelector)].filter((el) => {
      if (!visible(el)) return false;
      if (el.closest('[role="menu"], [role="tooltip"], [aria-modal="true"]')) return false;
      const position = getComputedStyle(el).position;
      if (position !== 'absolute' && position !== 'fixed') {
        // A static panel inside a positioned anchor still floats; judge by the anchor.
        const anchor = el.parentElement;
        if (!anchor) return false;
        const p = getComputedStyle(anchor).position;
        if (p !== 'absolute' && p !== 'fixed') return false;
      }
      return !el.parentElement?.closest(surfaceSelector);
    });
    for (let i = 0; i < floating.length; i++) {
      for (let j = i + 1; j < floating.length; j++) {
        const a = floating[i].getBoundingClientRect();
        const b = floating[j].getBoundingClientRect();
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1) {
          add({
            kind: 'overlap',
            what: name(floating[i]),
            of: name(floating[j]),
            by: Math.min(w, h),
          });
        }
      }
    }
    return found;
  });
}
