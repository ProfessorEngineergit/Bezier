/**
 * Drawing sheets or physics drawings, the first group in Drawings' bar. Both are sheets of one
 * book; this switches the visible kind by opening that kind's first sheet. Without a physics
 * drawing there is nothing to switch to, so there is no toggle (a solved study in Simulation makes
 * the first one).
 */

export type DrawingKind = 'sheets' | 'physics';

export function DrawingKindToggle({
  kind,
  onKind,
  physicsCount,
}: {
  kind: DrawingKind;
  onKind: (kind: DrawingKind) => void;
  physicsCount: number;
}) {
  if (physicsCount === 0 && kind === 'sheets') return null;
  return (
    <fieldset aria-label="Kind of drawing" className="dwg-toolbar__group dwg-kind">
      <button aria-pressed={kind === 'sheets'} onClick={() => onKind('sheets')} type="button">
        Drawings
      </button>
      <button aria-pressed={kind === 'physics'} onClick={() => onKind('physics')} type="button">
        Physics
        {physicsCount > 0 && <small>{physicsCount}</small>}
      </button>
    </fieldset>
  );
}
