/**
 * Where a menu, a submenu or a tooltip goes: from its trigger, flipped instead of cut off at a
 * window edge, and never closer to the edge than the stage margin. Pure, so it is tested without a
 * page.
 */

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Placed {
  x: number;
  y: number;
  /** Opened up instead of down, or left instead of right, because there was no room. */
  flippedY: boolean;
  flippedX: boolean;
}

const pointRect = (x: number, y: number): Rect => ({ left: x, top: y, right: x, bottom: y });

/** A DOMRect also has x and y, so a box is told apart from a point by its right edge, not by x. */
function isBox(anchor: Rect | { x: number; y: number; right?: never }): anchor is Rect {
  return 'right' in anchor && typeof anchor.right === 'number';
}

/**
 * A menu under its trigger, left edges together; above it when there is no room below; shifted in
 * from a side edge. A point (a right-click) opens the menu with its corner at the pointer.
 */
export function placeMenu(
  anchor: Rect | { x: number; y: number; right?: never },
  size: Size,
  view: Size,
  edge: number,
  gap = 4,
): Placed {
  const isPoint = !isBox(anchor);
  const a = isBox(anchor) ? anchor : pointRect(anchor.x, anchor.y);
  const below = a.bottom + gap;
  const above = a.top - gap - size.height;
  const room = (y: number) => y >= edge && y + size.height <= view.height - edge;
  let y = below;
  let flippedY = false;
  if (!room(below) && room(above)) {
    y = above;
    flippedY = true;
  } else if (!room(below)) {
    y = Math.max(edge, view.height - edge - size.height);
  }
  let x = a.left;
  let flippedX = false;
  if (x + size.width > view.width - edge) {
    // At a point the menu opens to the left of it; under a trigger it lines up with its right edge.
    x = isPoint ? a.left - size.width : a.right - size.width;
    flippedX = true;
  }
  // Wider than the window (a phone): the left edge stays in view, the CSS keeps the width in.
  x = Math.max(edge, Math.min(x, view.width - edge - size.width));
  return { x, y, flippedX, flippedY };
}

/**
 * A submenu beside the item that opens it, top edges together, overlapping the parent by `overlap`
 * so the pointer crosses no gap; on the left when there is no room on the right.
 */
export function placeSubmenu(
  item: Rect,
  size: Size,
  view: Size,
  edge: number,
  overlap = 4,
): Placed {
  let x = item.right - overlap;
  let flippedX = false;
  if (x + size.width > view.width - edge) {
    x = item.left + overlap - size.width;
    flippedX = true;
  }
  x = Math.min(Math.max(edge, x), view.width - edge - size.width);
  let y = item.top;
  const flippedY = y + size.height > view.height - edge;
  if (flippedY) y = Math.max(edge, view.height - edge - size.height);
  return { x, y, flippedX, flippedY };
}

type Point = { x: number; y: number };

const side = (p: Point, a: Point, b: Point) =>
  (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);

/** Whether `p` lies in the triangle a, b, c (edges included). */
export function inTriangle(p: Point, a: Point, b: Point, c: Point): boolean {
  const d1 = side(p, a, b);
  const d2 = side(p, b, c);
  const d3 = side(p, c, a);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

/**
 * The safe triangle: from where the pointer was when it left the parent item to the submenu's near
 * corners, widened by `spread` degrees at the pointer, so a slightly drooping diagonal still counts.
 * While the pointer moves inside it, hovering other items does not close the open submenu.
 */
export function inSafeTriangle(pointer: Point, from: Point, submenu: Rect, spread = 15): boolean {
  const toRight = submenu.left >= from.x;
  const nearX = toRight ? submenu.left : submenu.right;
  const grow = Math.tan((spread * Math.PI) / 180) * Math.abs(nearX - from.x);
  const top = { x: nearX, y: submenu.top - grow };
  const bottom = { x: nearX, y: submenu.bottom + grow };
  return inTriangle(pointer, from, top, bottom);
}
