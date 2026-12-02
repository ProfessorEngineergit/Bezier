/**
 * Wall thickness: colours the model by how thick it is at every point, against the thinnest wall
 * the printer or the process can make. Red is too thin, green is fine; the panel says what the
 * thinnest wall is. It looks, and changes nothing.
 */

import { NumberField } from '@bezier/ui/system';
import { type RefObject, useEffect, useMemo, useState } from 'react';
import { InspectionPanel } from './InspectionPanel.js';
import type { SessionView } from './session.js';
import { ResultScale } from './simulation/ResultScale.js';
import type { ViewportHandle } from './Viewport.js';

/** A wall two lines of a 0.4 mm nozzle wide, the usual thinnest print. */
const DEFAULT_LIMIT = 0.8;

export function WallThicknessPanel({
  view,
  handleRef,
  onClose,
}: {
  view: SessionView | null;
  handleRef: RefObject<ViewportHandle | null>;
  onClose: () => void;
}) {
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const [found, setFound] = useState<{ thinnest: number; thin: number } | null>(null);
  const display = view?.display ?? null;

  useEffect(() => {
    if (display === null) return;
    setFound(handleRef.current?.showWallThickness(limit) ?? null);
    return () => {
      handleRef.current?.showWallThickness(null);
    };
  }, [display, limit, handleRef]);

  const verdict = useMemo(() => {
    if (found === null) return 'Nothing to measure yet.';
    if (!Number.isFinite(found.thinnest)) return 'Nothing to measure yet.';
    const thinnest = `Thinnest wall ${found.thinnest.toFixed(2)} mm`;
    if (found.thin === 0) return `${thinnest}. Everything is above the limit.`;
    return `${thinnest}. ${Math.max(1, Math.round(found.thin * 100))} % of the part is under it.`;
  }, [found]);

  return (
    <InspectionPanel label="Wall thickness" onClose={onClose} title="Wall thickness">
      <div className="wall-panel">
        {/* Dragged up or down like every number in Bezier, a twentieth of a millimetre per pixel. */}
        <NumberField
          defaultValue={DEFAULT_LIMIT}
          label="Thinnest allowed"
          min={0.05}
          onChange={setLimit}
          onScrub={setLimit}
          step={0.05}
          unit="mm"
          value={limit}
        />
        <ResultScale
          handleRef={handleRef}
          banded={false}
          legend={{ label: 'Wall', unit: 'mm', min: 0, max: limit * 3, palette: 'safety' }}
        />
        <p className="wall-panel__verdict">{verdict}</p>
      </div>
    </InspectionPanel>
  );
}
