import { createContext, type ReactNode, useContext } from 'react';
import { createPortal } from 'react-dom';

/**
 * The top of the canvas, one stack: whatever floats there (the Live pill, a workspace's bar, a tool's
 * hint) is put into the stage's top slot and lines up under the one before it, centred on the free
 * band between the panels, instead of each placing itself and landing on another. `order` says
 * which comes first: what is always there before what comes and goes.
 */
export const CanvasTopSlot = createContext<HTMLElement | null>(null);

export const TOP_ORDER = { presence: 0, bar: 1, hint: 2 } as const;

export function CanvasTop({
  order,
  children,
}: {
  order: keyof typeof TOP_ORDER;
  children: ReactNode;
}) {
  const slot = useContext(CanvasTopSlot);
  const item = (
    <div className="stage__top-item" style={{ order: TOP_ORDER[order] }}>
      {children}
    </div>
  );
  return slot === null ? null : createPortal(item, slot);
}
