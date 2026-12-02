import { describe, expect, it } from 'vitest';
import { inSafeTriangle, inTriangle, placeMenu, placeSubmenu } from './place.js';

const view = { width: 1000, height: 700 };
const size = { width: 200, height: 300 };

describe('placeMenu', () => {
  it('opens under its trigger, left edges together', () => {
    const p = placeMenu({ left: 100, top: 50, right: 180, bottom: 80 }, size, view, 8);
    expect(p).toEqual({ x: 100, y: 84, flippedX: false, flippedY: false });
  });

  it('opens above when there is no room below', () => {
    const p = placeMenu({ left: 100, top: 600, right: 180, bottom: 630 }, size, view, 8);
    expect(p.flippedY).toBe(true);
    expect(p.y + size.height).toBe(596);
  });

  it('lines up with the right edge of a trigger near the right edge of the window', () => {
    const p = placeMenu({ left: 900, top: 50, right: 990, bottom: 80 }, size, view, 8);
    expect(p.flippedX).toBe(true);
    expect(p.x + size.width).toBe(990 - 0);
  });

  it('keeps its left edge in a window narrower than the menu (a phone)', () => {
    const phone = { width: 360, height: 780 };
    const p = placeMenu(
      { left: 250, top: 20, right: 350, bottom: 60 },
      { width: 400, height: 300 },
      phone,
      8,
    );
    expect(p.x).toBe(8);
  });

  it('takes a DOMRect-like box (with x and y) as a box, not as a point', () => {
    const rect = {
      x: 100,
      y: 50,
      left: 100,
      top: 50,
      right: 180,
      bottom: 80,
      width: 80,
      height: 30,
    };
    expect(placeMenu(rect, size, view, 8).y).toBe(84);
  });

  it('at a pointer opens to its left near the right edge, and never past the margin', () => {
    const p = placeMenu({ x: 950, y: 100 }, size, view, 8);
    expect(p.x).toBe(750);
    const tight = placeMenu({ x: 5, y: 5 }, { width: 200, height: 690 }, view, 8);
    expect(tight.x).toBe(8);
    expect(tight.y).toBe(8);
  });
});

describe('placeSubmenu', () => {
  it('sits beside its item, overlapping by a little, and flips left at the window edge', () => {
    const item = { left: 100, top: 200, right: 300, bottom: 228 };
    expect(placeSubmenu(item, size, view, 8)).toMatchObject({ x: 296, y: 200, flippedX: false });
    const far = { left: 700, top: 200, right: 900, bottom: 228 };
    expect(placeSubmenu(far, size, view, 8)).toMatchObject({ x: 504, flippedX: true });
  });
});

describe('safe triangle', () => {
  it('contains points on the way to the submenu, not points beside it', () => {
    expect(inTriangle({ x: 1, y: 1 }, { x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 4 })).toBe(true);
    const submenu = { left: 300, top: 150, right: 500, bottom: 450 };
    const from = { x: 250, y: 214 };
    expect(inSafeTriangle({ x: 280, y: 260 }, from, submenu)).toBe(true);
    expect(inSafeTriangle({ x: 260, y: 300 }, from, submenu)).toBe(false);
    // Widened by 15°: a little above the submenu's top corner still counts.
    expect(inSafeTriangle({ x: 299, y: 140 }, from, submenu)).toBe(true);
  });
});
