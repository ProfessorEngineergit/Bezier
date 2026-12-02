/**
 * A scrolling area whose thumb sits in the panel inset, beside the rows. The native scrollbar is
 * hidden (system.css): it would take width from the rows and move them off the field's edge, by a
 * different amount in each engine. Edges fade only where more content lies beyond them.
 */

import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { cx } from './Panel.js';

/** Shortest thumb, so a long list keeps something to see. */
const MIN_THUMB = 24;
/** How long the thumb stays after the last scroll. */
const LINGER = 900;

export interface ThumbBox {
  top: number;
  height: number;
}

/** The thumb's place for a view of `view` px showing `content` px scrolled by `scrolled`. */
export function thumbFor(
  view: number,
  content: number,
  scrolled: number,
  inset = 0,
): ThumbBox | null {
  if (content <= view + 1) return null;
  const track = view - 2 * inset;
  const height = Math.max(MIN_THUMB, (track * view) / content);
  const travel = track - height;
  const top = inset + (travel * scrolled) / (content - view);
  return { top, height };
}

/** The list inside carries the accessible name; the area itself is only the scrolling. */
export function ScrollArea({ children, className }: { children: ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const update = useCallback(() => {
    const r = root.current;
    const v = view.current;
    const t = thumb.current;
    if (r === null || v === null || t === null) return;
    const box = thumbFor(v.clientHeight, v.scrollHeight, v.scrollTop, 4);
    r.toggleAttribute('data-more-above', v.scrollTop > 0.5);
    r.toggleAttribute('data-more-below', v.scrollTop + v.clientHeight < v.scrollHeight - 0.5);
    if (box === null) {
      t.hidden = true;
      return;
    }
    t.hidden = false;
    t.style.top = `${String(box.top)}px`;
    t.style.height = `${String(box.height)}px`;
  }, []);

  useLayoutEffect(update);

  useEffect(() => {
    const v = view.current;
    if (v === null) return;
    const observer = new ResizeObserver(update);
    observer.observe(v);
    for (const child of v.children) observer.observe(child);
    return () => observer.disconnect();
  }, [update]);

  const scrolled = () => {
    update();
    root.current?.setAttribute('data-scrolling', '');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => root.current?.removeAttribute('data-scrolling'),
      LINGER,
    );
  };

  return (
    <div className={cx('bz-scroll', className)} ref={root}>
      <div className="bz-scroll__view" onScroll={scrolled} ref={view}>
        {children}
      </div>
      <div aria-hidden="true" className="bz-scroll__thumb" hidden ref={thumb} />
    </div>
  );
}
