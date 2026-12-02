/**
 * The bridge from the view settings (display, edges, grid, axes, lens, section) to the viewport,
 * which takes them through its imperative handle.
 */

import type { ViewSettings } from '@bezier/ui';
import { type RefObject, useEffect } from 'react';
import { sectionCut } from './inspection-mode.js';
import type { ViewportHandle } from './Viewport.js';

export function useViewportBridge(
  viewportRef: RefObject<ViewportHandle | null>,
  settings: ViewSettings,
): void {
  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) return;
    viewport.setDisplayMode(settings.display);
    viewport.setEdgesVisible(settings.showEdges);
    viewport.setGridVisible(settings.showGrid);
    viewport.setGridPlane(settings.gridPlane);
    viewport.setAxesVisible(settings.showAxes);
    viewport.setFieldOfView(settings.fieldOfView);
    viewport.setSection(sectionCut(settings));
  }, [viewportRef, settings]);
}
