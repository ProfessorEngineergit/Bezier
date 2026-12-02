/**
 * Dragging a row onto another (a body onto a folder, a step to a new place). Pointer events, not
 * native drag and drop, which WebKit and the desktop app handle unreliably and which draws a static
 * bitmap: a small glass tag with the row's name follows the pointer, the target under it is marked
 * with `data-drop`, Escape cancels. A press that never travels past the threshold stays a click.
 *
 * Targets carry `data-drop-target="<id>"`; `accepts` decides which of them take this row.
 */

/** How far the pointer travels before a press becomes a drag. */
const THRESHOLD = 5;

export interface RowDrag {
  /** Shown on the tag that follows the pointer. */
  label: string;
  /** Whether the target with this id takes the dragged row. */
  accepts: (target: string) => boolean;
  /** Released over a target that accepts it. */
  onDrop: (target: string) => void;
  /** The drag has started (past the threshold): the click that ends the press is not a click. */
  onStart?: () => void;
}

/** Watches a press; returns a function that abandons it. */
export function watchRowDrag(press: PointerEvent, drag: RowDrag): () => void {
  const doc = (press.target as Node | null)?.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  let dragging = false;
  let tag: HTMLElement | null = null;
  let over: HTMLElement | null = null;

  const targetAt = (x: number, y: number): HTMLElement | null => {
    tag?.style.setProperty('visibility', 'hidden');
    const hit = doc.elementFromPoint(x, y);
    tag?.style.removeProperty('visibility');
    const target = hit?.closest<HTMLElement>('[data-drop-target]') ?? null;
    if (target === null) return null;
    return drag.accepts(target.dataset.dropTarget ?? '') ? target : null;
  };

  const mark = (target: HTMLElement | null) => {
    if (target === over) return;
    over?.removeAttribute('data-drop');
    over = target;
    over?.setAttribute('data-drop', '');
  };

  const move = (event: PointerEvent) => {
    if (!dragging) {
      if (Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) < THRESHOLD)
        return;
      dragging = true;
      drag.onStart?.();
      tag = doc.createElement('div');
      tag.className = 'bz-pill bz-drag-tag';
      tag.textContent = drag.label;
      doc.body.append(tag);
      doc.documentElement.dataset.rowDragging = '';
    }
    if (tag !== null) {
      tag.style.left = `${String(event.clientX + 12)}px`;
      tag.style.top = `${String(event.clientY + 8)}px`;
    }
    mark(targetAt(event.clientX, event.clientY));
  };

  const finish = (drop: boolean) => {
    win.removeEventListener('pointermove', move);
    win.removeEventListener('pointerup', up);
    win.removeEventListener('pointercancel', cancel);
    win.removeEventListener('keydown', key, true);
    const target = over;
    mark(null);
    tag?.remove();
    tag = null;
    delete doc.documentElement.dataset.rowDragging;
    if (drop && dragging && target !== null) drag.onDrop(target.dataset.dropTarget ?? '');
    // The click that follows a drag must not select the row it started on.
    if (dragging) {
      const swallow = (event: Event) => {
        event.stopPropagation();
        event.preventDefault();
      };
      win.addEventListener('click', swallow, { capture: true, once: true });
      win.setTimeout(() => win.removeEventListener('click', swallow, { capture: true }), 0);
    }
  };
  const up = () => finish(true);
  const cancel = () => finish(false);
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !dragging) return;
    event.preventDefault();
    event.stopPropagation();
    finish(false);
  };

  win.addEventListener('pointermove', move);
  win.addEventListener('pointerup', up);
  win.addEventListener('pointercancel', cancel);
  win.addEventListener('keydown', key, true);
  return cancel;
}
