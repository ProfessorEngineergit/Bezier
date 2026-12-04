/**
 * Drops whatever is in hand (sketch in progress, tool, flyout, measurement, selection) when another
 * project opens, since tool targets belong to one document, and when a lesson starts, so it begins
 * from a clear screen. An open flyout (Transform, Tools, Parts) is put down too when something
 * outside the rail is pressed that is not a pick on the model.
 */

import { type RefObject, useEffect, useRef } from 'react';
import { GUIDE_START } from './nib.js';

export function usePutDown(documentId: string, putDown: () => void): void {
  const latest = useRef(putDown);
  latest.current = putDown;
  const previous = useRef(documentId);
  useEffect(() => {
    if (previous.current === documentId) return;
    previous.current = documentId;
    latest.current();
  }, [documentId]);
  useEffect(() => {
    const onStart = () => latest.current();
    window.addEventListener(GUIDE_START, onStart);
    return () => window.removeEventListener(GUIDE_START, onStart);
  }, []);
}

/** What the canvas can say about a point on it: whether it lands on the model. */
interface Picks {
  pick(screenX: number, screenY: number): unknown;
}

/**
 * Shuts an open category flyout on a press outside the left rail. A press on the model is a pick
 * for the flyout's tool (a face for Boss, an edge for Fillet), so the flyout stays; a press on the
 * empty background or anywhere else shuts it. Sketch is a mode, not a flyout, and stays: its tools
 * are used on the canvas. Menus opened from the flyout count as inside.
 */
export function useFlyoutPutDown(
  category: string | null,
  close: () => void,
  canvas: RefObject<Picks | null>,
): void {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (category === null || category === 'sketch') return;
    const onPress = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('.rail--left, .bz-menu, .bz-tooltip') != null) return;
      if (target instanceof HTMLCanvasElement && target.matches('canvas.viewport')) {
        const box = target.getBoundingClientRect();
        const hit = canvas.current?.pick(event.clientX - box.left, event.clientY - box.top);
        if (hit != null) return;
      }
      latest.current();
    };
    document.addEventListener('pointerdown', onPress, true);
    return () => document.removeEventListener('pointerdown', onPress, true);
  }, [category, canvas]);
}
