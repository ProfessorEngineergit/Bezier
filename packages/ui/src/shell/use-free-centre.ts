import { type RefObject, useLayoutEffect } from 'react';

/**
 * Publishes the free part of the canvas, between whatever stands at its left and right edges (the
 * rails, the items panel, a workspace's inspector), as `--free-left` and `--free-right` on the stage:
 * the distances from the stage's edges, in pixels. Everything that floats centred over the canvas
 * (the Live pill, a tool's bar, Move/Rotate, the study bar) centres on that band with
 * `--free-centre` and is never wider than `--free-width`, so it cannot run under a panel, whichever
 * workspace and panels are open.
 *
 * Measured rather than computed from each panel's width token, because panels are resized by hand,
 * slide in and out, and each workspace has its own.
 */
// A rail counts by its band of buttons; its labels are hover overlays and may cover the canvas.
export const EDGE_SELECTOR = {
  left: '.rail--left .rail__icons, .items-panel, [data-edge="left"]',
  right: '.rail--right .rail__icons, [data-edge="right"]',
};

export function freeBand(
  stage: DOMRect,
  left: readonly DOMRect[],
  right: readonly DOMRect[],
): { left: number; right: number } {
  // The innermost edge on each side wins: a panel beside the rail, or the rail beside a panel. A
  // panel dragged across the middle no longer stands at that edge and does not count.
  const middle = stage.left + stage.width / 2;
  const leftEdge = Math.max(
    0,
    ...left.filter((r) => r.left + r.width / 2 < middle).map((r) => r.right - stage.left),
  );
  const rightEdge = Math.max(
    0,
    ...right.filter((r) => r.left + r.width / 2 > middle).map((r) => stage.right - r.left),
  );
  return { left: Math.round(leftEdge), right: Math.round(rightEdge) };
}

export function useFreeCentre(stageRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (stage === null) return;
    let frame = 0;
    // Hidden on its own counts as absent; hidden with the whole stage (the library in front) still
    // counts, so the numbers are right the moment the stage shows again.
    const visible = (el: Element) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      return (
        getComputedStyle(el).visibility !== 'hidden' ||
        getComputedStyle(stage).visibility === 'hidden'
      );
    };
    const measure = () => {
      frame = 0;
      const rects = (selector: string) =>
        [...stage.querySelectorAll(selector)]
          .filter(visible)
          .map((el) => el.getBoundingClientRect());
      const band = freeBand(
        stage.getBoundingClientRect(),
        rects(EDGE_SELECTOR.left),
        rects(EDGE_SELECTOR.right),
      );
      stage.style.setProperty('--free-left', `${band.left}px`);
      stage.style.setProperty('--free-right', `${band.right}px`);
    };
    const soon = () => {
      if (frame === 0) frame = requestAnimationFrame(measure);
    };
    measure();
    const resize = new ResizeObserver(soon);
    resize.observe(stage);
    const watched = new Set<Element>();
    const watch = () => {
      for (const el of stage.querySelectorAll(`${EDGE_SELECTOR.left}, ${EDGE_SELECTOR.right}`)) {
        if (watched.has(el)) continue;
        watched.add(el);
        resize.observe(el);
      }
      soon();
    };
    watch();
    // Panels come and go with the workspace; only direct changes of the stage's tree matter.
    const mutations = new MutationObserver(watch);
    mutations.observe(stage, { childList: true, subtree: true });
    // Panels slide in; measure again when their movement ends.
    stage.addEventListener('transitionend', soon);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      stage.removeEventListener('transitionend', soon);
    };
  }, [stageRef]);
}
