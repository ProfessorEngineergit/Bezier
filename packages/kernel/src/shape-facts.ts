/** What Measure reads off one picked face or edge, from the exact geometry, not the mesh. */
import { planeOfFace } from './occt-support.js';
import type { ShapeFacts, Vec3 } from './types.js';
import type { loadOcct } from './wasm.js';

type RawKernel = Awaited<ReturnType<typeof loadOcct>>;
type Handle = ReturnType<RawKernel['makeBox']>;

/**
 * Round surfaces and the parameter that runs around their radius: a cylinder's angle (u), a
 * sphere's meridian (v), a torus's small circle (v), which is a fillet's round. Read from three
 * points on the surface: the binding's `surfaceCurvature` returns its fields in the wrong order.
 */
const AROUND: Record<string, 'u' | 'v'> = { cylinder: 'u', sphere: 'v', torus: 'v' };

export function shapeFacts(occt: RawKernel, shape: Handle): ShapeFacts {
  const type = String(occt.getShapeType(shape));
  if (type === 'face') return faceFacts(occt, shape);
  if (type === 'edge') return edgeFacts(occt, shape);
  throw new Error(`Only a face or an edge can be measured, not a ${type}.`);
}

function faceFacts(occt: RawKernel, face: Handle): ShapeFacts {
  const surface = String(occt.surfaceType(face));
  const around = AROUND[surface];
  let radius: number | null = null;
  if (around !== undefined) {
    const uv = occt.uvBounds(face);
    const u = (uv.uMin + uv.uMax) / 2;
    const v = (uv.vMin + uv.vMax) / 2;
    // Three points spread over the face's own span, so a trimmed round (a fillet) works too.
    const at = (t: number) =>
      around === 'u'
        ? occt.pointOnSurface(face, uv.uMin + (uv.uMax - uv.uMin) * t, v)
        : occt.pointOnSurface(face, u, uv.vMin + (uv.vMax - uv.vMin) * t);
    radius = throughThree(at(0.1), at(0.4), at(0.7))?.radius ?? null;
  }
  return {
    kind: 'face',
    surface,
    area: occt.getSurfaceArea(face),
    centre: occt.getSurfaceCenterOfMass(face),
    normal: surface === 'plane' ? planeOfFace(occt, face).normal : null,
    radius,
  };
}

function edgeFacts(occt: RawKernel, edge: Handle): ShapeFacts {
  const curve = String(occt.curveType(edge));
  const { first, last } = occt.curveParameters(edge);
  const at = (t: number) => occt.curvePointAtParam(edge, first + (last - first) * t);
  const start = at(0);
  const end = at(1);
  const circle = curve === 'circle' ? throughThree(at(0), at(1 / 3), at(2 / 3)) : null;
  return {
    kind: 'edge',
    curve,
    length: occt.curveLength(edge),
    start,
    end,
    closed: occt.curveIsClosed(edge),
    radius: circle?.radius ?? null,
    centre: circle?.centre ?? null,
  };
}

/** The circle through three points, or null when they lie on a line. */
export function throughThree(a: Vec3, b: Vec3, c: Vec3): { centre: Vec3; radius: number } | null {
  const ab = sub(b, a);
  const ac = sub(c, a);
  const n = cross(ab, ac);
  const nn = dot(n, n);
  if (nn < 1e-18) return null;
  // Circumcentre: a + ((|ac|² (n × ab)) + (|ab|² (ac × n))) / 2|n|².
  const p = cross(n, ab);
  const q = cross(ac, n);
  const s = dot(ac, ac) / (2 * nn);
  const t = dot(ab, ab) / (2 * nn);
  const centre = {
    x: a.x + p.x * s + q.x * t,
    y: a.y + p.y * s + q.y * t,
    z: a.z + p.z * s + q.z * t,
  };
  const r = sub(a, centre);
  return { centre, radius: Math.sqrt(dot(r, r)) };
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
