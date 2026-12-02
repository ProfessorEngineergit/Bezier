/**
 * Tooltips for anything with `data-tip` (and an optional `data-tip-key`): drawn by the system, so
 * they look the same in every engine, float above every panel and follow the look. They replace the
 * native `title`, which waits too long, cannot show a key and is clipped by nothing but looks like
 * nothing else in the app.
 *
 * The first one waits a moment; once one has shown, the next appears at once, so moving along a row
 * of buttons reads them out. A press, a key or a scroll hides it.
 */

import { placeMenu } from './logic/place.js';

const FIRST = 500;
/** How long after a tooltip hides the next one still shows at once. */
const WARM = 400;
const EDGE = 8;

export function installTooltips(doc: Document = document): () => void {
  const win = doc.defaultView;
  if (win === null) return () => {};
  let timer: number | undefined;
  let shownFor: Element | null = null;
  let tip: HTMLDivElement | null = null;
  let pending: Element | null = null;
  let lastHidden = 0;

  const hide = () => {
    win.clearTimeout(timer);
    pending = null;
    if (tip !== null) {
      tip.remove();
      tip = null;
      lastHidden = win.performance.now();
    }
    shownFor?.removeAttribute('aria-describedby');
    shownFor = null;
  };

  const show = (target: Element) => {
    const text = target.getAttribute('data-tip');
    if (text === null || text === '' || !target.isConnected) return;
    hide();
    tip = doc.createElement('div');
    tip.className = 'bz-tooltip';
    tip.id = 'bz-tooltip';
    tip.setAttribute('role', 'tooltip');
    tip.textContent = text;
    const key = target.getAttribute('data-tip-key');
    if (key !== null && key !== '') {
      const k = doc.createElement('kbd');
      k.className = 'bz-key';
      k.textContent = key;
      tip.append(k);
    }
    doc.body.append(tip);
    const anchor = target.getBoundingClientRect();
    const size = { width: tip.offsetWidth, height: tip.offsetHeight };
    // Centred under the target, above it where there is no room below.
    const centred = {
      left: anchor.left + anchor.width / 2 - size.width / 2,
      right: anchor.left + anchor.width / 2 + size.width / 2,
      top: anchor.top,
      bottom: anchor.bottom,
    };
    const p = placeMenu(centred, size, { width: win.innerWidth, height: win.innerHeight }, EDGE, 6);
    tip.style.left = `${String(p.x)}px`;
    tip.style.top = `${String(p.y)}px`;
    shownFor = target;
    target.setAttribute('aria-describedby', 'bz-tooltip');
  };

  const schedule = (target: Element) => {
    win.clearTimeout(timer);
    const warm = tip !== null || win.performance.now() - lastHidden < WARM;
    pending = target;
    if (warm) show(target);
    else timer = win.setTimeout(() => show(target), FIRST);
  };

  const over = (event: Event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-tip]') : null;
    if (target === shownFor) return;
    if (target === null) {
      hide();
      return;
    }
    schedule(target);
  };
  const focus = (event: Event) => {
    const target = event.target instanceof Element ? event.target.closest('[data-tip]') : null;
    if (target?.matches(':focus-visible')) schedule(target);
  };

  doc.addEventListener('pointerover', over, true);
  doc.addEventListener('focusin', focus, true);
  // Focus leaving the element the tip is for hides it; focus moving elsewhere (a menu item taking
  // focus as the pointer reaches it) does not.
  const blur = (event: Event) => {
    const from = event.target;
    const owner = shownFor ?? pending;
    if (owner !== null && from instanceof Node && owner.contains(from)) hide();
  };
  doc.addEventListener('focusout', blur, true);
  doc.addEventListener('pointerdown', hide, true);
  doc.addEventListener('keydown', hide, true);
  doc.addEventListener('scroll', hide, true);
  return () => {
    hide();
    doc.removeEventListener('pointerover', over, true);
    doc.removeEventListener('focusin', focus, true);
    doc.removeEventListener('focusout', blur, true);
    doc.removeEventListener('pointerdown', hide, true);
    doc.removeEventListener('keydown', hide, true);
    doc.removeEventListener('scroll', hide, true);
  };
}
