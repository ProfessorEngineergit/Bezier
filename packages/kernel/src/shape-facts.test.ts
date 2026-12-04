/** Measure's facts about one face or edge, checked against the sizes the shapes were made with. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { KernelResult } from './errors.js';
import type { GeometryKernel, Profile } from './kernel.js';
import { createOcctKernel } from './occt-kernel.js';
import { throughThree } from './shape-facts.js';
import type { ShapeFacts, ShapeId } from './types.js';

function ok<T>(result: KernelResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function onXY(loop: Profile['loops'][number]): Profile {
  return {
    loops: [loop],
    origin: { x: 0, y: 0, z: 0 },
    normal: { x: 0, y: 0, z: 1 },
    xDirection: { x: 1, y: 0, z: 0 },
  };
}

const square = onXY([
  { kind: 'line', start: { x: 0, y: 0 }, end: { x: 40, y: 0 } },
  { kind: 'line', start: { x: 40, y: 0 }, end: { x: 40, y: 30 } },
  { kind: 'line', start: { x: 40, y: 30 }, end: { x: 0, y: 30 } },
  { kind: 'line', start: { x: 0, y: 30 }, end: { x: 0, y: 0 } },
]);

let kernel: GeometryKernel;
beforeAll(async () => {
  kernel = await createOcctKernel();
});

async function facts(shape: ShapeId, type: 'face' | 'edge'): Promise<ShapeFacts[]> {
  const parts = ok(await kernel.subShapes(shape, type));
  return Promise.all(parts.map(async (part) => ok(await kernel.measureShape(part))));
}

describe('measureShape', () => {
  it('reads a flat face: its area, centre and outward normal', async () => {
    const box = ok(await kernel.extrude(square, 10));
    const top = (await facts(box, 'face')).find(
      (f) => f.kind === 'face' && f.normal !== null && f.normal.z > 0.99,
    );
    expect(top).toMatchObject({ kind: 'face', surface: 'plane', radius: null });
    if (top?.kind !== 'face') throw new Error('no top face');
    expect(top.area).toBeCloseTo(1200, 6);
    expect(top.centre).toMatchObject({ x: expect.closeTo(20, 6), z: expect.closeTo(10, 6) });
  });

  it('reads a fillet as a round face with the radius it was made with', async () => {
    const box = ok(await kernel.extrude(square, 10));
    const edges = ok(await kernel.subShapes(box, 'edge'));
    const rounded = ok(await kernel.fillet(box, [edges[0] as ShapeId], 3)).shape;
    const round = (await facts(rounded, 'face')).filter((f) => f.kind === 'face' && f.radius);
    expect(round).toHaveLength(1);
    expect(round[0]).toMatchObject({ surface: 'cylinder', radius: expect.closeTo(3, 9) });
    // Its two curved edges are quarter circles of the same radius.
    const arcs = (await facts(rounded, 'edge')).filter((f) => f.kind === 'edge' && f.radius);
    expect(arcs).toHaveLength(2);
    for (const arc of arcs) {
      if (arc.kind !== 'edge') continue;
      expect(arc.radius).toBeCloseTo(3, 9);
      expect(arc.length).toBeCloseTo((Math.PI * 3) / 2, 9);
      expect(arc.closed).toBe(false);
    }
  });

  it('reads a hole: the wall as a cylinder, its rim as a closed circle with centre', async () => {
    const pin = ok(
      await kernel.extrude(onXY([{ kind: 'circle', center: { x: 5, y: -2 }, radius: 4 }]), 12),
    );
    const faces = await facts(pin, 'face');
    expect(faces.find((f) => f.kind === 'face' && f.surface === 'cylinder')).toMatchObject({
      radius: expect.closeTo(4, 9),
      area: expect.closeTo(2 * Math.PI * 4 * 12, 6),
    });
    const rims = (await facts(pin, 'edge')).filter(
      (f) => f.kind === 'edge' && f.curve === 'circle',
    );
    expect(rims.length).toBeGreaterThanOrEqual(2);
    for (const rim of rims) {
      if (rim.kind !== 'edge') continue;
      expect(rim).toMatchObject({ closed: true, radius: expect.closeTo(4, 9) });
      expect(rim.length).toBeCloseTo(8 * Math.PI, 9);
      expect(rim.centre).toMatchObject({ x: expect.closeTo(5, 9), y: expect.closeTo(-2, 9) });
    }
  });

  it('reads a fillet on a round edge (a torus) by its round, not by its sweep', async () => {
    const pin = ok(
      await kernel.extrude(onXY([{ kind: 'circle', center: { x: 0, y: 0 }, radius: 10 }]), 8),
    );
    const edges = ok(await kernel.subShapes(pin, 'edge'));
    let rim: ShapeId | undefined;
    for (const edge of edges) {
      const fact = ok(await kernel.measureShape(edge));
      if (fact.kind === 'edge' && fact.curve === 'circle' && fact.start.z > 7.9) rim = edge;
    }
    if (rim === undefined) throw new Error('no top rim');
    const rounded = ok(await kernel.fillet(pin, [rim], 2)).shape;
    const torus = (await facts(rounded, 'face')).find(
      (f) => f.kind === 'face' && f.surface === 'torus',
    );
    expect(torus).toMatchObject({ radius: expect.closeTo(2, 9) });
  });

  it('reads a straight edge: its length and ends, no radius', async () => {
    const box = ok(await kernel.extrude(square, 10));
    const lines = (await facts(box, 'edge')).filter((f) => f.kind === 'edge');
    expect(lines.every((f) => f.kind === 'edge' && f.curve === 'line' && f.radius === null)).toBe(
      true,
    );
    expect(lines.map((f) => (f.kind === 'edge' ? Math.round(f.length) : 0)).sort()).toEqual(
      [10, 10, 10, 10, 30, 30, 30, 30, 40, 40, 40, 40].sort(),
    );
  });
});

describe('throughThree', () => {
  it('finds the circle through three points in any plane, and none on a line', () => {
    const tilt = (x: number, y: number) => ({ x, y: y * 0.6, z: y * 0.8 + 7 });
    const circle = throughThree(tilt(5, 0), tilt(0, 5), tilt(-5, 0));
    expect(circle?.radius).toBeCloseTo(5, 12);
    expect(circle?.centre).toMatchObject({ x: expect.closeTo(0, 12), z: expect.closeTo(7, 12) });
    expect(throughThree({ x: 0, y: 0, z: 0 }, { x: 1, y: 1, z: 1 }, { x: 2, y: 2, z: 2 })).toBe(
      null,
    );
  });
});
