/** What Measure reads off the picked bodies (volume, surface, centre) and off one clicked face or edge. */
import type { StableRef } from '@bezier/core';
import type { MassProperties, ShapeFacts } from '@bezier/kernel';
import { formatArea, formatLength, formatVolume, type ViewSettings } from '@bezier/ui';
import { type MutableRefObject, useEffect, useState } from 'react';
import type { Session } from './session.js';

export function BodyMeasure({
  faces,
  count,
  sessionRef,
  settings,
}: {
  /** The faces of the picked bodies, all of them. */
  faces: readonly StableRef[];
  count: number;
  sessionRef: MutableRefObject<Session | null>;
  settings: ViewSettings;
}) {
  const [mass, setMass] = useState<MassProperties | null>(null);
  useEffect(() => {
    let live = true;
    setMass(null);
    if (faces.length === 0) return;
    void sessionRef.current?.massOf(faces).then((found) => {
      if (live) setMass(found);
    });
    return () => {
      live = false;
    };
  }, [faces, sessionRef]);
  if (faces.length === 0) return null;
  const at = mass?.centre;
  return (
    <section aria-label="Body measurements" className="measure-body">
      <p className="inspection-panel__eyebrow">
        {count === 1 ? 'Picked body' : `${count} picked bodies`}
      </p>
      {mass === null ? (
        <p className="measure-hint">Measuring…</p>
      ) : (
        <dl className="measure-result measure-body__result">
          <div>
            <dt>Volume</dt>
            <dd>{formatVolume(mass.volume, settings)}</dd>
          </div>
          <div>
            <dt>Surface</dt>
            <dd>{formatArea(mass.area, settings)}</dd>
          </div>
          {at !== undefined && (
            <div>
              <dt>Centre</dt>
              <dd>{[at.x, at.y, at.z].map((v) => formatLength(v, settings)).join(', ')}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}

const FACES: Record<string, string> = {
  plane: 'Flat face',
  cylinder: 'Cylindrical face',
  cone: 'Conical face',
  sphere: 'Spherical face',
  torus: 'Rounded face',
};

/** A face or edge as people name it: a fillet on a curved edge is a rounded face, a full circle a circle. */
export function factsTitle(facts: ShapeFacts): string {
  if (facts.kind === 'face') return FACES[facts.surface] ?? 'Curved face';
  if (facts.curve === 'line') return 'Straight edge';
  if (facts.curve === 'circle') return facts.closed ? 'Circle' : 'Arc';
  return 'Curved edge';
}

/** The face or edge clicked last: its size and, when round, its radius. */
export function PickedMeasure({
  target,
  sessionRef,
  settings,
}: {
  target: StableRef | null;
  sessionRef: MutableRefObject<Session | null>;
  settings: ViewSettings;
}) {
  const [facts, setFacts] = useState<ShapeFacts | null>(null);
  useEffect(() => {
    let live = true;
    setFacts(null);
    if (target === null || target.kind === 'vertex') return;
    void sessionRef.current?.factsOf(target).then((found) => {
      if (live) setFacts(found);
    });
    return () => {
      live = false;
    };
  }, [target, sessionRef]);
  if (facts === null) return null;
  const length = (v: number) => formatLength(v, settings);
  const rows: [string, string][] =
    facts.kind === 'face'
      ? [['Area', formatArea(facts.area, settings)]]
      : [['Length', length(facts.length)]];
  if (facts.radius !== null) {
    rows.push(['Radius', length(facts.radius)]);
    // A fillet's round has no diameter anyone asks for; a hole, a pin, a ball and a circle do.
    if (facts.kind === 'edge' || facts.surface !== 'torus')
      rows.push(['Diameter', length(facts.radius * 2)]);
  }
  return (
    <section aria-label="Picked measurements" className="measure-body">
      <p className="inspection-panel__eyebrow">{factsTitle(facts)}</p>
      <dl className="measure-facts">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
